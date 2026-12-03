import type { INestApplication } from '@nestjs/common';
import { OrgRole } from '../../core/org-role.js';
import { todayUtc } from '../ledger-date.js';
import { addDays } from '../occurrence-generator.js';
import {
  ALICE,
  ALICE_ORG,
  base,
  beforeNextTransaction,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  createAccount,
  send,
  withoutTimestamp,
} from './support/build-bank-test-app.js';
import type { InMemoryBankRepos } from './support/in-memory-bank-repos.js';
import { TransferCounterpartQuery } from './support/in-memory-transfer-counterpart.query.js';
import {
  createOwnerFixtures,
  NOT_FOUND_CASES,
  ORG_MEMBERS,
  ownerKeysIn,
  seedOrgRoles,
  UNIFORM_404,
  type OwnerFixtures,
} from './support/owner-matrix.js';

jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../payment-generated.query.js', () => jest.requireActual('./support/in-memory-payment-generated.query.js'));
jest.mock('../account-balances.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../reconciliation.query.js', () => jest.requireActual('./support/in-memory-reconciliation.query.js'));
jest.mock('../provider-bills-summary.query.js', () => jest.requireActual('./support/in-memory-provider-bills-summary.query.js'));
jest.mock('../transfer-counterpart.query.js', () => jest.requireActual('./support/in-memory-transfer-counterpart.query.js'));

type Body = Record<string, unknown>;
type Account = Body & { id: number };

const CONTEXTS: Array<[string, number | null]> = [['Personal', null], ['organization', ALICE_ORG]];

const uniqueName = (label: string): string => `${label} ${Math.random().toString(36).slice(2)}`;
const errorBody = (code: string, statusCode: number) => ({ error: { code, message: expect.any(String) }, statusCode });
const transfersPath = (orgId: number | null, accountId: number | string): string => `${base(orgId)}/accounts/${accountId}/transfers.json`;
const ledgerPath = (orgId: number | null, accountId: number): string => `${base(orgId)}/accounts/${accountId}/transactions.json`;
const body = (destinationId: number, fields: Body = {}): Body => ({
  destination_account_id: destinationId, amount: '150.00', date: '2026-01-10', ...fields,
});

describe('bank transfer routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const account = (orgId: number | null, fields: Body = {}, user = ALICE): Promise<Account> =>
    createAccount(app, user, orgId, { name: uniqueName('Account'), opening_date: '2026-01-01', ...fields });
  const post = (orgId: number | null, sourceId: number | string, payload: Body, user = ALICE) =>
    send(app, 'post', transfersPath(orgId, sourceId), user, payload);
  const ledger = async (orgId: number | null, accountId: number) =>
    (await send(app, 'get', ledgerPath(orgId, accountId), ALICE).expect(200)).body;
  const archive = (orgId: number | null, accountId: number) =>
    send(app, 'post', `${base(orgId)}/accounts/${accountId}/archive.json`, ALICE).expect(200);
  const written = () => [repos.transfers.rows.length, repos.transactions.rows.length];

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
    it('creates both sides, each pointing at the other, and refreshes the owner prefix', async () => {
      const source = await account(orgId, { name: uniqueName('Checking') });
      const destination = await account(orgId, { name: uniqueName('Broker'), type: 'investment' });

      const response = await post(orgId, source.id, body(destination.id, { description: '  Top-up  ', notes: 'n' })).expect(201);

      const { id, source: out, destination: into } = response.body.transfer;
      const side = (amount: string, transactionId: number, other: Account) => ({
        id: transactionId,
        date: '2026-01-10',
        amount,
        description: 'Top-up',
        notes: 'n',
        payment_generated: false,
        reconciliation: null,
        transfer: {
          id,
          counterpart: {
            transaction_id: transactionId === out.id ? into.id : out.id,
            account_id: other.id,
            account_name: other.name,
            account_type: other.type,
            account_archived: false,
            cleared: false,
          },
        },
        created_at: expect.any(String),
        updated_at: expect.any(String),
      });
      expect(out).toEqual(side('-150.00', out.id, destination));
      expect(into).toEqual(side('150.00', into.id, source));
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
      expect(ownerKeysIn(response.body)).toEqual([]);
    });

    it('shows the linked rows on both ledgers, with one counterpart lookup per page', async () => {
      const source = await account(orgId);
      const destination = await account(orgId, { type: 'debt' });
      const { transfer } = (await post(orgId, source.id, body(destination.id)).expect(201)).body;
      await post(orgId, source.id, body(destination.id, { amount: '1' })).expect(201);
      const lookups = TransferCounterpartQuery.calls;

      const sourceLedger = await ledger(orgId, source.id);

      expect(TransferCounterpartQuery.calls).toBe(lookups + 1);
      const destinationLedger = await ledger(orgId, destination.id);
      const rowOf = (read: { transactions: Array<{ id: number }> }, id: number) => read.transactions.find((row) => row.id === id);
      expect(rowOf(sourceLedger, transfer.source.id)).toMatchObject({
        amount: '-150.00', payment_generated: false, transfer: transfer.source.transfer,
      });
      expect(rowOf(destinationLedger, transfer.destination.id)).toMatchObject({
        amount: '150.00', payment_generated: false, transfer: transfer.destination.transfer,
      });
      expect(JSON.stringify(sourceLedger)).not.toMatch(/transfer_id|transferId/);
    });

    it('resolves the counterpart on a PATCH, and a DELETE of one side removes both', async () => {
      const source = await account(orgId);
      const destination = await account(orgId);
      const { transfer } = (await post(orgId, source.id, body(destination.id)).expect(201)).body;
      const transactionPath = (accountId: number, id: number) => `${base(orgId)}/accounts/${accountId}/transactions/${id}.json`;

      const patched = await send(app, 'patch', transactionPath(source.id, transfer.source.id), ALICE, { notes: 'x' }).expect(200);

      expect(patched.body.transfer).toEqual(transfer.source.transfer);

      await send(app, 'delete', transactionPath(destination.id, transfer.destination.id), ALICE).expect(204);

      expect((await ledger(orgId, source.id)).transactions).toEqual([]);
      expect((await ledger(orgId, destination.id)).transactions).toEqual([]);
      expect(repos.transfers.rows.map((row) => row.id)).not.toContain(transfer.id);
    });

    it('uses the default texts for a blank description, and stores blank notes as null', async () => {
      const source = await account(orgId, { name: uniqueName('Checking') });
      const destination = await account(orgId, { name: uniqueName('Savings') });

      const response = await post(orgId, source.id, body(destination.id, { description: '   ', notes: '  ' })).expect(201);

      expect(response.body.transfer.source).toMatchObject({ description: `Transfer to ${destination.name}`, notes: null });
      expect(response.body.transfer.destination).toMatchObject({ description: `Transfer from ${source.name}`, notes: null });
    });

    it('answers 404 for a provider_expense source, writing nothing', async () => {
      const provider = await account(orgId, { type: 'provider_expense' });
      const destination = await account(orgId);
      const before = written();

      const response = await post(orgId, provider.id, body(destination.id)).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it('answers 422 TRANSFER_SAME_ACCOUNT when the destination is the source', async () => {
      const source = await account(orgId);
      const before = written();

      const response = await post(orgId, source.id, body(source.id)).expect(422);

      expect(withoutTimestamp(response)).toEqual(errorBody('TRANSFER_SAME_ACCOUNT', 422));
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it('answers one generic 422 ACCOUNT_NOT_FOUND for every unusable destination', async () => {
      const source = await account(orgId);
      const otherContext = await account(orgId === null ? ALICE_ORG : null);
      const bobs = await account(null, {}, BOB);
      const bobsOrg = await account(BOB_ORG, {}, BOB);
      const provider = await account(orgId, { type: 'provider_expense' });
      const archived = await account(orgId);
      await archive(orgId, archived.id);
      const before = written();

      const bodies: object[] = [];
      for (const id of [999999, otherContext.id, bobs.id, bobsOrg.id, provider.id, archived.id]) {
        const response = await post(orgId, source.id, body(id)).expect(422);
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
        bodies.push(withoutTimestamp(response));
      }

      bodies.forEach((rejected) => expect(rejected).toEqual(errorBody('ACCOUNT_NOT_FOUND', 422)));
      expect(written()).toEqual(before);
    });

    it('answers 422 CURRENCY_MISMATCH between currencies', async () => {
      const source = await account(orgId, { currency: 'BRL' });
      const destination = await account(orgId, { currency: 'USD' });
      const before = written();

      const response = await post(orgId, source.id, body(destination.id)).expect(422);

      expect(withoutTimestamp(response)).toEqual(errorBody('CURRENCY_MISMATCH', 422));
      expect(written()).toEqual(before);
    });

    it('answers 409 ACCOUNT_ARCHIVED for an archived source', async () => {
      const source = await account(orgId);
      const destination = await account(orgId);
      await archive(orgId, source.id);
      const before = written();

      const response = await post(orgId, source.id, body(destination.id)).expect(409);

      expect(withoutTimestamp(response)).toEqual(errorBody('ACCOUNT_ARCHIVED', 409));
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it.each([
      ['source', 409, 'ACCOUNT_ARCHIVED'],
      ['destination', 422, 'ACCOUNT_NOT_FOUND'],
    ])('re-checks a %s archived meanwhile under the share locks (%i)', async (which, status, code) => {
      const source = await account(orgId);
      const destination = await account(orgId);
      const target = which === 'source' ? source : destination;
      const locks = repos.accounts.locks.length;
      const before = written();
      beforeNextTransaction(app, () => {
        (repos.accounts.rows.find((row) => row.id === target.id) as { archivedAt: Date | null }).archivedAt = new Date();
      });

      const response = await post(orgId, source.id, body(destination.id)).expect(status);

      expect(withoutTimestamp(response)).toEqual(errorBody(code, status));
      expect(repos.accounts.locks.slice(locks)).toContain('pessimistic_read');
      expect(written()).toEqual(before);
    });

    it.each([
      ['a zero amount', { amount: '0' }],
      ['a negative amount', { amount: '-1.00' }],
      ['more decimals than the source currency', { amount: '1.001' }],
      ['an amount over 10^13 minor units', { amount: '100000000000.01' }],
      ['a numeric amount', { amount: 1 }],
      ['a date after UTC today + 1', { date: addDays(todayUtc(new Date()), 2) }],
      ['a malformed date', { date: '2026-13-01' }],
      ['a description over 255 characters', { description: 'x'.repeat(256) }],
      ['an unknown key', { currency: 'BRL' }],
      ['a transfer_id', { transfer_id: 1 }],
      ['no destination', { destination_account_id: undefined }],
    ])('answers 400 for %s, writing nothing', async (_label, fields) => {
      const source = await account(orgId, { currency: 'BRL' });
      const destination = await account(orgId, { currency: 'BRL' });
      const before = written();

      const response = await post(orgId, source.id, body(destination.id, fields)).expect(400);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it('accepts a date of UTC today + 1', async () => {
      const source = await account(orgId);
      const destination = await account(orgId);

      await post(orgId, source.id, body(destination.id, { date: addDays(todayUtc(new Date()), 1) })).expect(201);
    });
  });

  describe('owner matrix', () => {
    let fixtures: OwnerFixtures;

    beforeAll(async () => {
      fixtures = await createOwnerFixtures(app);
    });

    it.each(NOT_FOUND_CASES)('answers the uniform 404 for $label', async ({ user, admin, orgId, accountId }) => {
      const before = written();

      const response = await send(app, 'post', transfersPath(orgId, accountId(fixtures)), user, body(fixtures.alicePersonal), admin);

      expect(response.status).toBe(404);
      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it('answers 404 before validating the body', async () => {
      await post(null, fixtures.bobPersonal, body(fixtures.alicePersonal, { amount: '0' })).expect(404);
    });

    it('answers 422 for a destination of another owner', async () => {
      const response = await post(ALICE_ORG, fixtures.aliceOrg, body(fixtures.bobOrg)).expect(422);

      expect(withoutTimestamp(response)).toEqual(errorBody('ACCOUNT_NOT_FOUND', 422));
    });

    it('lets an organization member with the user role create a transfer', async () => {
      const destination = await account(ALICE_ORG);

      const response = await post(ALICE_ORG, fixtures.aliceOrg, body(destination.id), ORG_MEMBERS[OrgRole.USER]).expect(201);

      expect(response.headers['x-cache-invalidate']).toBe(base(ALICE_ORG));
    });
  });
});
