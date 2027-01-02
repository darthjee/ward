import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { calendarRow, paid, payBill, provider, regular, undoBill } from '../../support/bank/bills/bill-payments.fixtures.js';
import { billOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
import { ALICE, ALICE_ORG, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, seedOrgRoles } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

interface LedgerRow {
  id: number;
  amount: string;
  payment_generated: boolean;
  transfer: { id: number; counterpart: { transaction_id: number; account_id: number } } | null;
}

describe('bill payments as linked pairs (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    let seedMembership: Parameters<typeof seedOrgRoles>[0];
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const rowPath = (orgId: number | null, accountId: number, id: number): string =>
    `${base(orgId)}/accounts/${accountId}/transactions/${id}.json`;
  const ledger = async (orgId: number | null, accountId: number): Promise<LedgerRow[]> =>
    (await send(app, 'get', `${base(orgId)}/accounts/${accountId}/transactions.json`, ALICE).expect(200)).body.transactions;

  // Pays the 2026-01-05 occurrence of a fresh provider's bill from a fresh checking account, with a charge.
  async function payLoan(orgId: number | null) {
    const checking = await regular(app, orgId);
    const loan = await provider(app, orgId);
    await payBill(app, orgId, billOf(repos, loan.id), '2026-01-05', paid(checking.id, { paid_on: '2026-01-06', amount: '200.00' })).expect(201);
    const payment = repos.billPayments.rows.find((row) => row.sourceAccountId === loan.id);
    const ids = {
      payment: payment?.paymentTransactionId as number,
      withdrawal: payment?.withdrawalTransactionId as number,
      charge: payment?.chargeTransactionId as number,
    };

    return { checking, loan, ids };
  }

  const errorBody = (code: string, statusCode: number) => ({ error: { code, message: expect.any(String) }, statusCode });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    it('links the payment and the withdrawal on both ledgers and leaves the charge out', async () => {
      const { checking, loan, ids } = await payLoan(orgId);

      const loanRows = await ledger(orgId, loan.id);
      const checkingRows = await ledger(orgId, checking.id);
      const payment = loanRows.find((row) => row.id === ids.payment) as LedgerRow;
      const withdrawal = checkingRows.find((row) => row.id === ids.withdrawal) as LedgerRow;

      expect(payment).toMatchObject({
        payment_generated: true,
        transfer: { counterpart: { transaction_id: ids.withdrawal, account_id: checking.id } },
      });
      expect(withdrawal).toMatchObject({
        payment_generated: true,
        transfer: { id: payment.transfer?.id, counterpart: { transaction_id: ids.payment, account_id: loan.id } },
      });
      expect(loanRows.find((row) => row.id === ids.charge)).toMatchObject({ payment_generated: true, transfer: null });
      expect(repos.transfers.rows.map(({ id }) => id)).toContain(payment.transfer?.id);
    });

    it('leaves the classification of the payment, withdrawal and charge rows unset', async () => {
      const { ids } = await payLoan(orgId);

      const written = repos.transactions.rows.filter((row) => Object.values(ids).includes(row.id));

      expect(written.map((row) => row.classification ?? null)).toEqual([null, null, null]);
    });

    it('mirrors an amount edit onto the counterpart and the bill history, leaving the charge alone', async () => {
      const { checking, loan, ids } = await payLoan(orgId);

      const edited = await send(app, 'patch', rowPath(orgId, checking.id, ids.withdrawal), ALICE, { amount: '-120.00' }).expect(200);

      expect(edited.body).toMatchObject({ amount: '-120.00', payment_generated: true, transfer: { counterpart: { transaction_id: ids.payment } } });
      expect((await ledger(orgId, loan.id)).find((row) => row.id === ids.payment)?.amount).toBe('120.00');
      expect((await ledger(orgId, loan.id)).find((row) => row.id === ids.charge)?.amount).toBe('-200.00');
      const billHistory = await send(app, 'get', `${base(orgId)}/provider-bills/${billOf(repos, loan.id)}/bill-payments.json`, ALICE).expect(200);
      expect(billHistory.body.payments[0]).toMatchObject({ amount: '120.00', paid_on: '2026-01-06' });
    });

    it.each(['payment', 'withdrawal'] as const)('refuses a hand delete of the %s row with BILL_PAYMENT_TRANSACTION, without cache invalidation', async (side) => {
      const { checking, loan, ids } = await payLoan(orgId);
      const accountId = side === 'payment' ? loan.id : checking.id;

      const response = await send(app, 'delete', rowPath(orgId, accountId, ids[side]), ALICE).expect(409);

      expect(response.body).toMatchObject(errorBody('BILL_PAYMENT_TRANSACTION', 409));
      expect(response.body.error.message).toBe('Undo the payment from the bill instead');
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
      expect(repos.transactions.rows.filter((row) => [ids.payment, ids.withdrawal, ids.charge].includes(row.id))).toHaveLength(3);
    });

    it('still deletes the charge by hand', async () => {
      const { loan, ids } = await payLoan(orgId);

      await send(app, 'delete', rowPath(orgId, loan.id, ids.charge), ALICE).expect(204);

      expect(repos.transactions.rows.some((row) => row.id === ids.charge)).toBe(false);
      expect(repos.transactions.rows.some((row) => row.id === ids.payment)).toBe(true);
    });

    it('undo removes the three rows and the transfer row, reopening the occurrence', async () => {
      const { loan, ids } = await payLoan(orgId);
      const transferId = repos.transactions.rows.find((row) => row.id === ids.payment)?.transferId;

      await undoBill(app, orgId, billOf(repos, loan.id), '2026-01-05').expect(204);

      expect(repos.transactions.rows.some((row) => [ids.payment, ids.withdrawal, ids.charge].includes(row.id))).toBe(false);
      expect(transferId).toEqual(expect.any(Number));
      expect(repos.transfers.rows.some((row) => row.id === transferId)).toBe(false);
      expect(await calendarRow(app, orgId, loan.id)).toMatchObject({ nominal_date: '2026-01-05', payment: null });
    });
  });

  describe('roles in an organization', () => {
    it('answers 403 to a user on PATCH and DELETE of a pair row, and 409 to an admin on DELETE', async () => {
      const { checking, ids } = await payLoan(ALICE_ORG);
      const path = rowPath(ALICE_ORG, checking.id, ids.withdrawal);

      await send(app, 'patch', path, ORG_MEMBERS.user, { amount: '-120.00' }).expect(403);
      await send(app, 'delete', path, ORG_MEMBERS.user).expect(403);
      expect((await send(app, 'delete', path, ORG_MEMBERS.admin).expect(409)).body)
        .toMatchObject(errorBody('BILL_PAYMENT_TRANSACTION', 409));
      await send(app, 'patch', path, ORG_MEMBERS.admin, { amount: '-120.00' }).expect(200);
    });

    it('answers 400 to a user flipping the sign before the 403', async () => {
      const { checking, ids } = await payLoan(ALICE_ORG);

      await send(app, 'patch', rowPath(ALICE_ORG, checking.id, ids.withdrawal), ORG_MEMBERS.user, { amount: '120.00' }).expect(400);
    });
  });
});
