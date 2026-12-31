import type { INestApplication } from '@nestjs/common';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, beforeNextTransaction, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { seedOrgRoles, UNIFORM_404 } from '../../support/bank/owner-matrix.js';
import { linkPath, type TransferLinkPair, transferLinkE2e } from '../../support/bank/transfer-links/transfer-links-e2e.js';
import { errorBody } from '../../support/bank/transfers/transfers-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// `POST` / `DELETE .../transactions/:id/transfer.json`: the rejections, each writing nothing. The
// happy path lives in `transfer-links.e2e-spec.ts`.

describe('bank transfer link routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: Awaited<ReturnType<typeof buildBankTestApp>>['seedMembership'];

  const { account, row, link, unlink, storedAccount, archive, written, pair } = transferLinkE2e(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('%s', (_context, orgId) => {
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
    const rejections: Array<[string, (p: TransferLinkPair) => Promise<[number, number, number]> | [number, number, number], number, string, Body?]> = [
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
});
