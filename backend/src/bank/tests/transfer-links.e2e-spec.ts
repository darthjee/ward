import type { INestApplication } from '@nestjs/common';
import { OrgRole } from '../../core/owner/org-role.js';
import type { Transaction } from '../entities/transaction.entity.js';
import { type Body, CONTEXTS, uniqueName } from './support/bank-e2e.js';
import {
  ALICE,
  ALICE_ORG,
  base,
  beforeNextTransaction,
  BOB,
  buildBankTestApp,
  createAccount,
  send,
  withoutTimestamp,
} from './support/build-bank-test-app.js';
import type { InMemoryBankRepos } from './support/in-memory-bank-repos.js';
import {
  createOwnerFixtures,
  NOT_FOUND_CASES,
  ORG_MEMBERS,
  ownerKeysIn,
  seedOrgRoles,
  UNIFORM_403,
  UNIFORM_404,
  type OwnerFixtures,
} from './support/owner-matrix.js';

jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../payment-generated.query.js', () => jest.requireActual('./support/in-memory-payment-generated.query.js'));
jest.mock('../account-balances.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../reconciliation.query.js', () => jest.requireActual('./support/in-memory-reconciliation.query.js'));
jest.mock('../provider-bills-summary.query.js', () => jest.requireActual('./support/in-memory-provider-bills-summary.query.js'));
jest.mock('../transfer-counterpart.query.js', () => jest.requireActual('./support/in-memory-transfer-counterpart.query.js'));

type Account = Body & { id: number };

interface Pair {
  source: Account;
  destination: Account;
  out: number;
  into: number;
}

const errorBody = (code: string, statusCode: number, extra: Body = {}) =>
  ({ error: { code, message: expect.any(String), ...extra }, statusCode });
const linkPath = (orgId: number | null, accountId: number | string, transactionId: number | string): string =>
  `${base(orgId)}/accounts/${accountId}/transactions/${transactionId}/transfer.json`;
const transactionPath = (orgId: number | null, accountId: number, id: number): string =>
  `${base(orgId)}/accounts/${accountId}/transactions/${id}.json`;

describe('bank transfer link routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const account = (orgId: number | null, fields: Body = {}, user = ALICE): Promise<Account> =>
    createAccount(app, user, orgId, { name: uniqueName('Account'), opening_date: '2026-01-01', ...fields });
  const row = async (orgId: number | null, accountId: number, amount: string, user = ALICE): Promise<number> =>
    (await send(app, 'post', `${base(orgId)}/accounts/${accountId}/transactions.json`, user, {
      date: '2026-01-10', amount, description: 'Row',
    }).expect(201)).body.id as number;
  const link = (orgId: number | null, accountId: number | string, transactionId: number | string, counterpartId: unknown, user = ALICE) =>
    send(app, 'post', linkPath(orgId, accountId, transactionId), user, { counterpart_transaction_id: counterpartId });
  const unlink = (orgId: number | null, accountId: number | string, transactionId: number | string, user = ALICE) =>
    send(app, 'delete', linkPath(orgId, accountId, transactionId), user);
  const stored = (id: number): Transaction => repos.transactions.rows.find((candidate) => candidate.id === id) as Transaction;
  const storedAccount = (id: number) => repos.accounts.rows.find((candidate) => candidate.id === id) as { archivedAt: Date | null };
  const archive = (orgId: number | null, accountId: number) =>
    send(app, 'post', `${base(orgId)}/accounts/${accountId}/archive.json`, ALICE).expect(200);
  const written = () => [repos.transfers.rows.length, repos.transactions.rows.map((candidate) => candidate.transferId)];
  const pair = async (orgId: number | null, sourceFields: Body = {}, destinationFields: Body = {}, amounts = ['-150.00', '150.00']): Promise<Pair> => {
    const source = await account(orgId, { name: uniqueName('Checking'), ...sourceFields });
    const destination = await account(orgId, { name: uniqueName('Savings'), ...destinationFields });

    return { source, destination, out: await row(orgId, source.id, amounts[0]), into: await row(orgId, destination.id, amounts[1]) };
  };
  const tick = async (accountId: number, transactionId: number, finished: boolean): Promise<number> => {
    const statement = await repos.reconciliations.save(repos.reconciliations.create({
      accountId, statementDate: '2026-01-31', statementBalance: 0n, reconciledAt: finished ? new Date('2026-02-01T00:00:00Z') : null,
    }));
    stored(transactionId).reconciliationId = statement.id;

    return statement.id;
  };

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
    it('links two rows as a transfer (201, never cached, owner prefix invalidated)', async () => {
      const { source, destination, out, into } = await pair(orgId);

      const response = await link(orgId, source.id, out, into).expect(201);

      const { id, source: sent, destination: received } = response.body.transfer;
      expect(sent).toMatchObject({
        id: out,
        amount: '-150.00',
        payment_generated: false,
        transfer: { id, counterpart: { transaction_id: into, account_id: destination.id, account_name: destination.name, cleared: false } },
      });
      expect(received).toMatchObject({
        id: into, amount: '150.00', transfer: { id, counterpart: { transaction_id: out, account_id: source.id } },
      });
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
      expect(ownerKeysIn(response.body)).toEqual([]);
      expect([stored(out).transferId, stored(into).transferId]).toEqual([id, id]);
    });

    it('names the negative row the source when linking from the positive row', async () => {
      const { destination, out, into } = await pair(orgId);

      const response = await link(orgId, destination.id, into, out).expect(201);

      expect(response.body.transfer.source.id).toBe(out);
      expect(response.body.transfer.destination.id).toBe(into);
    });

    it('unlinks from either side (204, empty body), deleting the transfer row', async () => {
      const { source, destination, out, into } = await pair(orgId);
      const { transfer } = (await link(orgId, source.id, out, into).expect(201)).body;

      const response = await unlink(orgId, destination.id, into).expect(204);

      expect(response.text).toBe('');
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
      expect([stored(out).transferId, stored(into).transferId]).toEqual([null, null]);
      expect(repos.transfers.rows.map((candidate) => candidate.id)).not.toContain(transfer.id);
      const ledger = (await send(app, 'get', `${base(orgId)}/accounts/${source.id}/transactions.json`, ALICE).expect(200)).body;
      expect(ledger.transactions.find((candidate: { id: number }) => candidate.id === out)).toMatchObject({ transfer: null });
    });

    it('mirrors a PATCH amount only while linked', async () => {
      const { source, out, into } = await pair(orgId);
      await link(orgId, source.id, out, into).expect(201);

      await send(app, 'patch', transactionPath(orgId, source.id, out), ALICE, { amount: '-200.00' }).expect(200);
      expect(stored(into).amount).toBe(20000n);

      await unlink(orgId, source.id, out).expect(204);
      await send(app, 'patch', transactionPath(orgId, source.id, out), ALICE, { amount: '-300.00' }).expect(200);

      expect(stored(out).amount).toBe(-30000n);
      expect(stored(into).amount).toBe(20000n);
    });

    it.each([
      ['the source cleared', [['source', true]]],
      ['the destination cleared', [['destination', true]]],
      ['both cleared', [['source', true], ['destination', true]]],
      ['both open-ticked', [['source', false], ['destination', false]]],
    ] as const)('links and unlinks with %s, keeping the ticks', async (_label, ticks) => {
      const p = await pair(orgId);
      const rowOf = { source: p.out, destination: p.into };
      const statements = new Map<number, number>();
      for (const [side, finished] of ticks) statements.set(rowOf[side], await tick(p[side].id, rowOf[side], finished));

      await link(orgId, p.source.id, p.out, p.into).expect(201);
      await unlink(orgId, p.source.id, p.out).expect(204);

      for (const [id, statement] of statements) expect(stored(id).reconciliationId).toBe(statement);
    });

    it('applies the pair rule to a cleared counterpart once linked', async () => {
      const { source, destination, out, into } = await pair(orgId);
      await tick(destination.id, into, true);
      await link(orgId, source.id, out, into).expect(201);

      const response = await send(app, 'patch', transactionPath(orgId, source.id, out), ALICE, { amount: '-1.00' }).expect(409);

      expect(withoutTimestamp(response)).toEqual(errorBody('TRANSFER_COUNTERPART_CLEARED', 409));
    });

    it('unlinks on archived accounts', async () => {
      const { source, destination, out, into } = await pair(orgId);
      await link(orgId, source.id, out, into).expect(201);
      await archive(orgId, source.id);
      await archive(orgId, destination.id);

      await unlink(orgId, source.id, out).expect(204);
    });

    it('answers 404 for a provider_expense path account, writing nothing', async () => {
      const provider = await account(orgId, { type: 'provider_expense' });
      const { into } = await pair(orgId);
      const charge = await row(orgId, provider.id, '-150.00');
      const before = written();

      const response = await link(orgId, provider.id, charge, into).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect((await unlink(orgId, provider.id, charge)).status).toBe(404);
      expect(written()).toEqual(before);
    });

    it.each([
      ['a missing id', {}],
      ['a string id', { counterpart_transaction_id: '2' }],
      ['a zero id', { counterpart_transaction_id: 0 }],
      ['an unknown key', { counterpart_transaction_id: 2, color: 'red' }],
      ['a transfer_id', { counterpart_transaction_id: 2, transfer_id: 1 }],
    ])('answers 400 VALIDATION_FAILED for %s', async (_label, payload) => {
      const { source, out } = await pair(orgId);

      const response = await send(app, 'post', linkPath(orgId, source.id, out), ALICE, payload).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
    });

    // Each arrangement returns the request's path account, path row and counterpart.
    const rejections: Array<[string, (p: Pair) => Promise<[number, number, number]> | [number, number, number], number, string, Body?]> = [
      ['a missing counterpart', (p) => [p.source.id, p.out, 999999], 422, 'TRANSACTION_NOT_FOUND'],
      ['a counterpart on a provider_expense account', async (p) => {
        const provider = await account(orgId, { type: 'provider_expense' });
        return [p.source.id, p.out, await row(orgId, provider.id, '150.00')];
      }, 422, 'TRANSACTION_NOT_FOUND'],
      ['a counterpart on an archived account', async (p) => {
        await archive(orgId, p.destination.id);
        return [p.source.id, p.out, p.into];
      }, 422, 'TRANSACTION_NOT_FOUND'],
      ['the path row itself', (p) => [p.source.id, p.out, p.out], 422, 'TRANSFER_SAME_ACCOUNT'],
      ['a counterpart on the path account', async (p) => [p.source.id, p.out, await row(orgId, p.source.id, '150.00')], 422, 'TRANSFER_SAME_ACCOUNT'],
      ['a counterpart in another currency', async (p) => {
        const usd = await account(orgId, { currency: 'USD' });
        return [p.source.id, p.out, await row(orgId, usd.id, '150.00')];
      }, 422, 'CURRENCY_MISMATCH'],
      ['amounts that do not mirror', async (p) => [p.source.id, p.out, await row(orgId, p.destination.id, '151.00')], 422, 'TRANSFER_AMOUNT_MISMATCH'],
      ['an archived path account', async (p) => {
        await archive(orgId, p.source.id);
        return [p.source.id, p.out, p.into];
      }, 409, 'ACCOUNT_ARCHIVED'],
      ['an already-linked path row', async (p) => {
        const other = await row(orgId, p.destination.id, '150.00');
        await link(orgId, p.source.id, p.out, other).expect(201);
        return [p.source.id, p.out, p.into];
      }, 409, 'TRANSACTION_NOT_LINKABLE', { reason: 'already_linked', side: 'self' }],
      ['an already-linked counterpart', async (p) => {
        const other = await row(orgId, p.source.id, '-150.00');
        await link(orgId, p.source.id, other, p.into).expect(201);
        return [p.source.id, p.out, p.into];
      }, 409, 'TRANSACTION_NOT_LINKABLE', { reason: 'already_linked', side: 'counterpart' }],
    ];

    it.each(rejections)('answers %s with %i %s, writing nothing', async (_label, arrange, status, code, extra = {}) => {
      const [accountId, transactionId, counterpartId] = await arrange(await pair(orgId));
      const before = written();

      const response = await link(orgId, accountId, transactionId, counterpartId).expect(status);

      expect(withoutTimestamp(response)).toEqual(errorBody(code, status, extra));
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(written()).toEqual(before);
    });

    it.each(['source', 'destination'] as const)('re-checks a %s archived meanwhile under the locks', async (which) => {
      const p = await pair(orgId);
      const before = written();
      beforeNextTransaction(app, () => {
        storedAccount(p[which].id).archivedAt = new Date();
      });

      const response = await link(orgId, p.source.id, p.out, p.into);

      expect(response.status).toBe(which === 'source' ? 409 : 422);
      expect(response.body.error.code).toBe(which === 'source' ? 'ACCOUNT_ARCHIVED' : 'TRANSACTION_NOT_FOUND');
      expect(written()).toEqual(before);
    });

    it('answers 409 TRANSACTION_NOT_LINKED when unlinking a plain row', async () => {
      const { source, out } = await pair(orgId);

      const response = await unlink(orgId, source.id, out).expect(409);

      expect(withoutTimestamp(response)).toEqual(errorBody('TRANSACTION_NOT_LINKED', 409));
    });

    it('answers 404 when unlinking an unknown row', async () => {
      const { source } = await pair(orgId);

      expect(withoutTimestamp(await unlink(orgId, source.id, 999999).expect(404))).toEqual(UNIFORM_404);
    });
  });

  describe('owner matrix', () => {
    let fixtures: OwnerFixtures;

    beforeAll(async () => {
      fixtures = await createOwnerFixtures(app);
    });

    it.each(NOT_FOUND_CASES)('answers the uniform 404 for $label', async ({ user, admin, orgId, accountId }) => {
      const before = written();
      const id = fixtures.transactions.alicePersonal;
      const path = linkPath(orgId, accountId(fixtures), id);

      const linked = await send(app, 'post', path, user, { counterpart_transaction_id: id }, admin);
      const unlinked = await send(app, 'delete', path, user, undefined, admin);

      for (const response of [linked, unlinked]) {
        expect(response.status).toBe(404);
        expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
      }
      expect(written()).toEqual(before);
    });

    // The strict body pipe runs before the handler resolves the owner (the existing pipe-first
    // behaviour): a malformed body never reaches an owner lookup, so it reveals nothing.
    it('rejects a malformed body with 400 before any owner lookup, writing nothing', async () => {
      const before = written();
      const path = linkPath(null, fixtures.bobPersonal, fixtures.transactions.bobPersonal);

      const response = await send(app, 'post', path, ALICE, {}).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(written()).toEqual(before);
    });

    it('answers the same 422 for another owner\'s counterpart as for a missing one', async () => {
      const crossOwner = await link(ALICE_ORG, fixtures.aliceOrg, fixtures.transactions.aliceOrg, fixtures.transactions.bobOrg).expect(422);
      const personal = await link(ALICE_ORG, fixtures.aliceOrg, fixtures.transactions.aliceOrg, fixtures.transactions.alicePersonal).expect(422);
      const missing = await link(ALICE_ORG, fixtures.aliceOrg, fixtures.transactions.aliceOrg, 999999).expect(422);

      expect(withoutTimestamp(crossOwner)).toEqual(withoutTimestamp(missing));
      expect(withoutTimestamp(personal)).toEqual(withoutTimestamp(missing));
      expect(withoutTimestamp(missing)).toEqual({ error: { code: 'TRANSACTION_NOT_FOUND', message: 'transaction not found' }, statusCode: 422 });
    });

    it('lets an organization user link and unlink, but deleting a linked row still needs admin', async () => {
      const user = ORG_MEMBERS[OrgRole.USER];
      const source = await account(ALICE_ORG);
      const destination = await account(ALICE_ORG);
      const out = await row(ALICE_ORG, source.id, '-5.00', user);
      const into = await row(ALICE_ORG, destination.id, '5.00', user);

      const linked = await link(ALICE_ORG, source.id, out, into, user).expect(201);
      expect(linked.headers['x-cache-invalidate']).toBe(base(ALICE_ORG));

      const deleted = await send(app, 'delete', transactionPath(ALICE_ORG, source.id, out), user).expect(403);
      expect(withoutTimestamp(deleted)).toEqual(UNIFORM_403);

      await unlink(ALICE_ORG, source.id, out, user).expect(204);
    });

    it('never links rows of two different owners', async () => {
      const bobs = await account(null, {}, BOB);
      const bobRow = await row(null, bobs.id, '1.00', BOB);

      await link(null, bobs.id, bobRow, fixtures.transactions.alicePersonal, BOB).expect(422);
    });
  });
});
