import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import {
  archive,
  billPaymentPath,
  calendarRow,
  createBill,
  debt,
  paid,
  pay,
  payBill,
  provider,
  regular,
  undo,
  undoBill,
  unarchive,
} from '../../support/bank/bills/bill-payments.fixtures.js';
import { billOf, ledgerOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
import { ALICE, base, buildBankTestApp, NOT_FOUND_BODY, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Undoing a payment or a skip. The per-provider-bill cases live in `bill-payments.per-bill`.

describe('bill payments - undo (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('undo', () => {
      it('deletes the row and only the linked transactions that still exist; the occurrence is open / overdue again', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const unrelated = (await send(app, 'post', `${base(orgId)}/accounts/${fee.id}/transactions.json`, ALICE, {
          date: '2026-01-02',
          amount: '-1.00',
          description: 'Manual',
        }).expect(201)).body.id;
        await payBill(app, orgId, billOf(repos, fee.id), '2026-01-05', paid(checking.id)).expect(201);
        const withdrawal = repos.transactions.rows.find((row) => row.accountId === checking.id)?.id as number;
        // A pre-backfill payment is unlinked: only then can its withdrawal be deleted by hand.
        repos.transactions.rows.forEach((row) => {
          row.transferId = null;
        });
        await send(app, 'delete', `${base(orgId)}/accounts/${checking.id}/transactions/${withdrawal}.json`, ALICE).expect(204);

        const response = await undoBill(app, orgId, billOf(repos, fee.id), '2026-01-05').expect(204);

        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
        expect(repos.transactions.rows.filter((row) => row.accountId === fee.id).map(({ id }) => id)).toEqual([unrelated]);
        expect(repos.billPayments.rows.some((row) => row.sourceAccountId === fee.id)).toBe(false);
        expect(await calendarRow(app, orgId, fee.id)).toMatchObject({ status: 'overdue', payment: null });
      });

      it('deletes a charge already sent to the accountant', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        await payBill(app, orgId, billOf(repos, fee.id), '2026-01-05', paid(checking.id)).expect(201);
        const charge = repos.transactions.rows.find((row) => row.accountId === fee.id && row.amount < 0n);
        if (charge) charge.sentToAccountantAt = new Date();

        await undoBill(app, orgId, billOf(repos, fee.id), '2026-01-05').expect(204);

        expect(ledgerOf(repos, fee.id)).toEqual([]);
      });

      it('undoes a skip, and a one-off bill payment', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId);
        const fee = await provider(app, orgId);
        const bill = await createBill(app, orgId, fee.id, checking.id);
        await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(201);
        await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, paid(checking.id)).expect(201);

        await undo(app, orgId, loan.id, '2026-01-10').expect(204);
        await send(app, 'delete', billPaymentPath(orgId, bill.id), ALICE).expect(204);

        expect(ledgerOf(repos, fee.id)).toEqual([]);
        expect(repos.billPayments.rows.some((row) => [loan.id, fee.id].includes(row.sourceAccountId))).toBe(false);
        expect((await send(app, 'get', `${base(orgId)}/bills/${bill.id}.json`, ALICE).expect(200)).body.payment).toBeNull();
      });

      it('answers 404 when there is no payment', async () => {
        const loan = await debt(app, orgId);
        const checking = await regular(app, orgId);
        const bill = await createBill(app, orgId, (await provider(app, orgId)).id, checking.id);

        expect((await undo(app, orgId, loan.id, '2026-01-10').expect(404)).body).toEqual(NOT_FOUND_BODY);
        expect((await undo(app, orgId, loan.id, 'abc').expect(404)).body).toEqual(NOT_FOUND_BODY);
        await send(app, 'delete', billPaymentPath(orgId, bill.id), ALICE).expect(404);
      });

      it('undoes an off-schedule payment after a schedule edit', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId);
        await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);
        await send(app, 'patch', `${base(orgId)}/accounts/${loan.id}.json`, ALICE, { debt: { due_day: 15 } }).expect(200);

        await undo(app, orgId, loan.id, '2026-01-10').expect(204);
      });

      describe('archived accounts', () => {
        it('answers 409 for a payment whose source account is archived', async () => {
          const checking = await regular(app, orgId);
          const loan = await debt(app, orgId);
          await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);
          await archive(app, orgId, loan.id);

          expect((await undo(app, orgId, loan.id, '2026-01-10').expect(409)).body.error.code).toBe('ACCOUNT_ARCHIVED');
          await unarchive(app, orgId, loan.id);
          await undo(app, orgId, loan.id, '2026-01-10').expect(204);
        });

        it('answers 409 for a payment whose paying account is archived', async () => {
          const checking = await regular(app, orgId);
          const loan = await debt(app, orgId);
          const fee = await provider(app, orgId);
          const bill = await createBill(app, orgId, fee.id, checking.id);
          await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);
          await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, paid(checking.id)).expect(201);
          await archive(app, orgId, checking.id);

          expect((await undo(app, orgId, loan.id, '2026-01-10').expect(409)).body.error.code).toBe('ACCOUNT_ARCHIVED');
          await send(app, 'delete', billPaymentPath(orgId, bill.id), ALICE).expect(409);
        });

        it('answers 404 for a skip whose source account is archived', async () => {
          const loan = await debt(app, orgId);
          await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(201);
          await archive(app, orgId, loan.id);

          expect((await undo(app, orgId, loan.id, '2026-01-10').expect(404)).body).toEqual(NOT_FOUND_BODY);
        });

        it('answers 404 for a one-off bill whose provider is archived', async () => {
          const checking = await regular(app, orgId);
          const fee = await provider(app, orgId);
          const bill = await createBill(app, orgId, fee.id, checking.id);
          await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, paid(checking.id)).expect(201);
          await archive(app, orgId, fee.id);

          expect((await send(app, 'delete', billPaymentPath(orgId, bill.id), ALICE).expect(404)).body).toEqual(NOT_FOUND_BODY);
          await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, { status: 'skipped' }).expect(404);
        });
      });
    });
  });
});
