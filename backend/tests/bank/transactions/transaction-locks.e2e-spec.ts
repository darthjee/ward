import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { buildBankTestApp, type BankTestApp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { type RowState, STATEMENT_DATE } from '../../support/bank/lock-states-e2e.js';
import { ORG_MEMBERS, seedOrgRoles } from '../../support/bank/owner-matrix.js';
import { transactionLockE2e } from '../../support/bank/transactions/transaction-locks-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The lock matrix of `docs/agents/modules/bank/reconciliation.md` (*Lock matrix*) on `PATCH` and `DELETE
// .../transactions/:id.json` (api/existing-routes.md): the rows are the three states of a
// transaction, the columns the changed fields. The concurrency and lock-taking cases live in
// `transaction-locks.concurrency.e2e-spec.ts`.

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
    const { patch, remove, seed, rowOf, addPayment } = transactionLockE2e(() => app, () => repos, orgId);

    describe('the lock matrix', () => {
      it.each<[RowState, number, number, number]>([
        ['uncleared', 200, 200, 204],
        ['ticked', 200, 200, 204],
        ['cleared', 409, 200, 409],
      ])('on a %s row: amount/date PATCH %i, description/notes PATCH %i, DELETE %i', async (state, amountDate, textual, deletion) => {
        const amountRow = await seed(state);
        const dateRow = await seed(state);
        const textRow = await seed(state);
        const deleteRow = await seed(state);

        await patch(amountRow.accountId, amountRow.id, { amount: '20.00' }).expect(amountDate);
        await patch(dateRow.accountId, dateRow.id, { date: '2026-01-12' }).expect(amountDate);
        await patch(textRow.accountId, textRow.id, { description: 'Tea', notes: 'n' }).expect(textual);
        await remove(deleteRow.accountId, deleteRow.id).expect(deletion);
      });

      it('answers TRANSACTION_CLEARED with fixed text and applies nothing', async () => {
        const { accountId, id } = await seed('cleared');

        const response = await patch(accountId, id, { amount: '20.00', date: '2026-01-12', description: 'Tea' }).expect(409);

        expect(response.body.error).toEqual({ code: 'TRANSACTION_CLEARED', message: 'This transaction is part of a finished reconciliation.' });
        expect(rowOf(id)).toMatchObject({ amount: 1000n, date: '2026-01-10', description: 'Row' });
      });

      it('accepts an unchanged amount and date on a cleared row ("10" equals "10.00")', async () => {
        const { accountId, id } = await seed('cleared');

        const response = await patch(accountId, id, { amount: '10', date: '2026-01-10', description: 'Tea' }).expect(200);

        expect(response.body).toMatchObject({ amount: '10.00', description: 'Tea', reconciliation: { status: 'finished', statement_date: STATEMENT_DATE } });
      });

      it('answers 409 for a changed amount together with a description change, applying nothing', async () => {
        const { accountId, id } = await seed('cleared');

        await patch(accountId, id, { amount: '11.00', description: 'Tea' }).expect(409);

        expect(rowOf(id)).toMatchObject({ amount: 1000n, description: 'Row' });
      });

      it('answers 409 on DELETE of a cleared row for the owner and, in an organization, the admin', async () => {
        const { accountId, id } = await seed('cleared');

        await remove(accountId, id).expect(409);
        if (orgId !== null) {
          await remove(accountId, id, ORG_MEMBERS.admin).expect(409);
        }

        expect(repos.transactions.rows.some((row) => row.id === id)).toBe(true);
      });
    });

    describe('deleting a ticked row', () => {
      it('goes with its tick: the statement ticked_sum, difference and transaction_count change', async () => {
        const { client, accountId, id, statement } = await seed('ticked');

        expect((await client.show(accountId, statement!).expect(200)).body).toMatchObject({
          ticked_sum: '10.00', difference: '0.00', transaction_count: 1,
        });

        await remove(accountId, id).expect(204);

        expect((await client.show(accountId, statement!).expect(200)).body).toMatchObject({
          ticked_sum: '0.00', difference: '10.00', transaction_count: 0,
        });
      });
    });

    describe('moving a ticked row (auto-untick)', () => {
      it.each([
        ['past the statement date', '2026-02-05', null],
        ['before the opening date', '2025-12-31', null],
        ['to exactly the statement date', STATEMENT_DATE, 'open'],
        ['to exactly the opening date', '2026-01-01', 'open'],
      ])('%s', async (_label, date, expected) => {
        const { client, accountId, id, statement } = await seed('ticked');

        const response = await patch(accountId, id, { date }).expect(200);

        expect(response.body.reconciliation).toEqual(expected === null ? null : { id: statement, status: 'open', statement_date: STATEMENT_DATE });
        expect(rowOf(id).reconciliationId).toBe(expected === null ? null : statement);
        expect((await client.show(accountId, statement!).expect(200)).body).toMatchObject(
          expected === null ? { ticked_sum: '0.00', difference: '10.00', transaction_count: 0 } : { ticked_sum: '10.00', difference: '0.00' },
        );
      });

      it('keeps the tick on an amount change', async () => {
        const { client, accountId, id, statement } = await seed('ticked');

        await patch(accountId, id, { amount: '12.00' }).expect(200);

        expect((await client.show(accountId, statement!).expect(200)).body).toMatchObject({ ticked_sum: '12.00', difference: '-2.00' });
      });
    });

    describe('check order', () => {
      it('answers 403 (payment-generated) before TRANSACTION_CLEARED on PATCH, and TRANSACTION_CLEARED on DELETE', async () => {
        if (orgId === null) {
          return;
        }
        const { accountId, id } = await seed('cleared');
        await addPayment(accountId, id);

        await patch(accountId, id, { amount: '20.00' }, ORG_MEMBERS.user).expect(403);
        await patch(accountId, id, { amount: '20.00' }, ORG_MEMBERS.admin).expect(409);
        const deleted = await remove(accountId, id, ORG_MEMBERS.admin).expect(409);

        expect(deleted.body.error.code).toBe('TRANSACTION_CLEARED');
      });

      it('answers 400 for an invalid amount before ACCOUNT_ARCHIVED, and 409 ACCOUNT_ARCHIVED for a valid one', async () => {
        const { client, accountId, id } = await seed('uncleared');
        await client.archive(accountId);

        await patch(accountId, id, { amount: '0' }).expect(400);
        const archived = await patch(accountId, id, { description: 'Tea' }).expect(409);
        const deleted = await remove(accountId, id).expect(409);

        expect(archived.body.error.code).toBe('ACCOUNT_ARCHIVED');
        expect(deleted.body.error.code).toBe('ACCOUNT_ARCHIVED');
      });

      it('answers 404 for an unknown transaction before the 400', async () => {
        const { accountId } = await seed('uncleared');

        await patch(accountId, 999999, { amount: '0' }).expect(404);
      });
    });
  });
});
