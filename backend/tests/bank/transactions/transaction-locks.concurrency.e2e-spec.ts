import type { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import {
  ALICE,
  beforeNextTransaction,
  buildBankTestApp,
  send,
  type BankTestApp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';
import { STATEMENT_DATE } from '../../support/bank/lock-states-e2e.js';
import { seedOrgRoles } from '../../support/bank/owner-matrix.js';
import { STATEMENT_BALANCE, transactionLockE2e } from '../../support/bank/transactions/transaction-locks-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The reconciliation of created and edited rows, mass assignment, and the concurrency and lock-taking
// cases of `PATCH` and `DELETE .../transactions/:id.json` (the lock matrix itself lives in
// `transaction-locks.e2e-spec.ts`).

describe('transaction reconciliation locks (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: BankTestApp['seedMembership'];

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const { api, patch, remove, seed, rowOf } = transactionLockE2e(() => app, () => repos, orgId);

    describe('the reconciliation of a created or edited row', () => {
      it('POST dated inside a finished period is allowed and uncleared', async () => {
        const { client, accountId } = await seed('cleared');

        const created = await send(app, 'post', `${client.base}/accounts/${accountId}/transactions.json`, ALICE, {
          date: '2026-01-05', amount: '1.00', description: 'Late',
        }).expect(201);

        expect(created.body.reconciliation).toBeNull();
        expect(rowOf(created.body.id).reconciliationId).toBeNull();
      });

      it('PATCH answers the statement of the row, open or finished, from the account-scoped lookup', async () => {
        const ticked = await seed('ticked');
        const cleared = await seed('cleared');

        expect((await patch(ticked.accountId, ticked.id, { description: 'Tea' }).expect(200)).body.reconciliation)
          .toEqual({ id: ticked.statement, status: 'open', statement_date: STATEMENT_DATE });
        expect((await patch(cleared.accountId, cleared.id, { description: 'Tea' }).expect(200)).body.reconciliation)
          .toEqual({ id: cleared.statement, status: 'finished', statement_date: STATEMENT_DATE });
      });

      it('never joins a statement of another account', async () => {
        const other = await seed('cleared');
        const own = await seed('uncleared');
        rowOf(own.id).reconciliationId = other.statement;

        const response = await patch(own.accountId, own.id, { description: 'Tea' }).expect(200);

        expect(response.body.reconciliation).toBeNull();
      });
    });

    describe('mass assignment', () => {
      it.each([
        { reconciliation_id: 1 },
        { reconciliation: { id: 1 } },
        { transfer_id: 1 },
        { transfer: { id: 1 } },
      ])('rejects %j in a POST and a PATCH body with a 400', async (extra) => {
        const { client, accountId, id } = await seed('uncleared');

        await send(app, 'post', `${client.base}/accounts/${accountId}/transactions.json`, ALICE, {
          date: '2026-01-05', amount: '1.00', description: 'x', ...extra,
        }).expect(400);
        await patch(accountId, id, extra).expect(400);
        expect(rowOf(id).reconciliationId).toBeNull();
        expect(rowOf(id).transferId).toBeNull();
      });
    });

    describe('concurrent requests (a tick or a finish slipping in after the pre-checks)', () => {
      it('a tick first: the PATCH finds a ticked row and unticks it when the date leaves the statement', async () => {
        const client = api();
        const { id: accountId } = await client.account();
        const id = await client.transaction(accountId, '2026-01-10', '10.00');
        const statement = await client.open(accountId, STATEMENT_DATE, STATEMENT_BALANCE);
        beforeNextTransaction(app, () => client.ticks(accountId, statement, { tick: [id] }).expect(200));

        const response = await patch(accountId, id, { date: '2026-02-05' }).expect(200);

        expect(response.body.reconciliation).toBeNull();
        expect(rowOf(id).reconciliationId).toBeNull();
      });

      it('a finish first: the PATCH sees the cleared row and answers TRANSACTION_CLEARED, applying nothing', async () => {
        const { client, accountId, id, statement } = await seed('ticked');
        beforeNextTransaction(app, () => client.finish(accountId, statement!).expect(200));

        const response = await patch(accountId, id, { amount: '20.00' }).expect(409);

        expect(response.body.error.code).toBe('TRANSACTION_CLEARED');
        expect(rowOf(id).amount).toBe(1000n);
      });

      it('a finish first: the DELETE answers TRANSACTION_CLEARED', async () => {
        const { client, accountId, id, statement } = await seed('ticked');
        beforeNextTransaction(app, () => client.finish(accountId, statement!).expect(200));

        const response = await remove(accountId, id).expect(409);

        expect(response.body.error.code).toBe('TRANSACTION_CLEARED');
        expect(repos.transactions.rows.some((row) => row.id === id)).toBe(true);
      });
    });

    describe('under the locks', () => {
      it('takes the account row lock and the row lock on a PATCH and a DELETE', async () => {
        const { accountId, id } = await seed('uncleared');
        const locksBefore = repos.accounts.locks.length;

        await patch(accountId, id, { description: 'Tea' }).expect(200);
        await remove(accountId, id).expect(204);

        expect(repos.accounts.locks.slice(locksBefore)).toEqual(['pessimistic_write', 'pessimistic_write']);
      });

      it('maps a deadlock to CONCURRENT_UPDATE', async () => {
        const { accountId, id } = await seed('uncleared');
        const { manager } = app.get<{ manager: { transaction: unknown } }>(getDataSourceToken());
        const original = manager.transaction;
        manager.transaction = async () => {
          manager.transaction = original;
          throw mysqlError('ER_LOCK_DEADLOCK');
        };

        const response = await patch(accountId, id, { description: 'Tea' }).expect(409);

        expect(response.body.error.code).toBe('CONCURRENT_UPDATE');
        expect(rowOf(id).description).toBe('Row');
      });
    });
  });
});
