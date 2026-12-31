import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../../../src/bank/ledger-date.js';
import { addDays } from '../../../src/bank/occurrence-generator.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import {
  ALICE_ORG,
  beforeNextTransaction,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { seedOrgRoles, UNIFORM_404 } from '../../support/bank/owner-matrix.js';
import { errorBody, transferE2e } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// `POST .../accounts/:id/transfers.json`: the rejections, each writing nothing. The happy path
// lives in `transfers.e2e-spec.ts`.

describe('bank transfer routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const { account, archive, post, body, written } = transferE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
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
  });
});
