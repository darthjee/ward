import type { INestApplication } from '@nestjs/common';
import { ACCOUNT_NOT_FOUND, CONTEXTS } from '../../support/bank/bank-e2e.js';
import {
  addRecurring,
  archive,
  billPaymentPath,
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
import { ledgerOf, recurringOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
import {
  ALICE,
  base,
  BOB,
  buildBankTestApp,
  NOT_FOUND_BODY,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Paying, skipping and undoing per provider bill (recurring and one-off).

describe('bill payments - provider bills (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('per provider bill', () => {
      it('pays and undoes a recurring bill, with the bill description in the ledger and source_bill in the answer', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const [recurring] = recurringOf(repos, fee.id);

        const response = await payBill(app, orgId, recurring.id, '2026-01-05', paid(checking.id, { paid_on: '2026-01-05' })).expect(201);

        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
        expect(response.body).toMatchObject({ kind: 'provider_bill', status: 'paid', source_bill: { id: recurring.id }, bill: null });
        expect(ledgerOf(repos, fee.id)[0].description).toBe(`${recurring.description} — 2026-01-05`);
        expect(repos.billPayments.rows.find((row) => row.providerBillId === recurring.id)).toMatchObject({ billId: null, dueDate: '2026-01-05' });
        await payBill(app, orgId, recurring.id, '2026-01-05', { status: 'skipped' }).expect(409);
        await undoBill(app, orgId, recurring.id, '2026-01-05').expect(204);
        expect(repos.billPayments.rows.some((row) => row.providerBillId === recurring.id)).toBe(false);
        await repos.accounts.delete({ id: fee.id });
      });

      it('pays two recurring bills of one provider on the same date independently', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const [first] = recurringOf(repos, fee.id);
        const second = await addRecurring(app, orgId, fee.id);

        await payBill(app, orgId, first.id, '2026-01-05', paid(checking.id)).expect(201);
        await payBill(app, orgId, second.id, '2026-01-05', paid(checking.id)).expect(201);
        await payBill(app, orgId, second.id, '2026-01-05', { status: 'skipped' }).expect(409);
        await undoBill(app, orgId, first.id, '2026-01-05').expect(204);

        expect(repos.billPayments.rows.filter((row) => row.sourceAccountId === fee.id).map((row) => row.providerBillId)).toEqual([second.id]);
        await undoBill(app, orgId, second.id, '2026-01-05').expect(204);
        await repos.accounts.delete({ id: fee.id });
      });

      it('pays and undoes a one-off bill through either route, sharing one row', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId, { due_day: null });
        const bill = await createBill(app, orgId, fee.id, checking.id);

        await payBill(app, orgId, bill.id, '2026-01-20', paid(checking.id)).expect(201);
        await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, { status: 'skipped' }).expect(409);
        await send(app, 'delete', billPaymentPath(orgId, bill.id), ALICE).expect(204);
        await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, { status: 'skipped' }).expect(201);
        await payBill(app, orgId, bill.id, '2026-01-20', { status: 'skipped' }).expect(409);
        await undoBill(app, orgId, bill.id, '2026-01-21').expect(404);
        await undoBill(app, orgId, bill.id, '2026-01-20').expect(204);
        await repos.accounts.delete({ id: fee.id });
      });

      it('answers the uniform 404 for dates that are not an occurrence of the bill', async () => {
        const fee = await provider(app, orgId);
        const [recurring] = recurringOf(repos, fee.id);
        const hidden = await addRecurring(app, orgId, fee.id, { show_in_calendar: false });
        const early = await addRecurring(app, orgId, fee.id, { bills_from: '2026-03-01' });

        for (const [id, date] of [[recurring.id, '2026-01-06'], [recurring.id, 'abc'], [recurring.id, '2026-02-31'], [hidden.id, '2026-01-05'], [early.id, '2026-02-05']] as const) {
          expect((await payBill(app, orgId, id, date, { status: 'skipped' }).expect(404)).body).toEqual(NOT_FOUND_BODY);
        }
        expect((await undoBill(app, orgId, recurring.id, 'abc').expect(404)).body).toEqual(NOT_FOUND_BODY);
        await repos.accounts.delete({ id: fee.id });
      });

      it('answers 404 for a debt id, an unknown id and a non-numeric id', async () => {
        const loan = await debt(app, orgId);

        for (const id of [loan.id, 999999, 'abc']) {
          expect((await payBill(app, orgId, id, '2026-01-10', { status: 'skipped' }).expect(404)).body).toEqual(NOT_FOUND_BODY);
          expect((await undoBill(app, orgId, id, '2026-01-10').expect(404)).body).toEqual(NOT_FOUND_BODY);
        }
        await repos.accounts.delete({ id: loan.id });
      });

      it('answers 400 for an invalid body after the occurrence check, and 422 for a bad paying account', async () => {
        const fee = await provider(app, orgId);
        const [recurring] = recurringOf(repos, fee.id);

        await payBill(app, orgId, recurring.id, '2026-01-05', { status: 'skipped', amount: '1.00' }).expect(400);
        expect(withoutTimestamp(await payBill(app, orgId, recurring.id, '2026-01-05', paid(999999)).expect(422))).toEqual(ACCOUNT_NOT_FOUND);
        await repos.accounts.delete({ id: fee.id });
      });

      it('on an archived provider: POST answers 404, DELETE answers 404 for a skip and 409 for a payment', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const [recurring] = recurringOf(repos, fee.id);
        await payBill(app, orgId, recurring.id, '2026-01-05', paid(checking.id)).expect(201);
        await payBill(app, orgId, recurring.id, '2026-02-05', { status: 'skipped' }).expect(201);
        await archive(app, orgId, fee.id);

        await payBill(app, orgId, recurring.id, '2026-03-05', { status: 'skipped' }).expect(404);
        await undoBill(app, orgId, recurring.id, '2026-02-05').expect(404);
        expect((await undoBill(app, orgId, recurring.id, '2026-01-05').expect(409)).body.error.code).toBe('ACCOUNT_ARCHIVED');
        await unarchive(app, orgId, fee.id);
        await undoBill(app, orgId, recurring.id, '2026-02-05').expect(204);
        await undoBill(app, orgId, recurring.id, '2026-01-05').expect(204);
        await repos.accounts.delete({ id: fee.id });
      });

      it('undoes an off-schedule (drifted) payment', async () => {
        const fee = await provider(app, orgId);
        const [recurring] = recurringOf(repos, fee.id);
        await payBill(app, orgId, recurring.id, '2026-01-05', { status: 'skipped' }).expect(201);
        await send(app, 'patch', `${base(orgId)}/provider-bills/${recurring.id}.json`, ALICE, { due_day: 15 }).expect(200);

        await undoBill(app, orgId, recurring.id, '2026-01-05').expect(204);
        await repos.accounts.delete({ id: fee.id });
      });

      it('answers the account-level occurrence routes and bill-payments.json with the foreign-account 404 for a provider', async () => {
        const fee = await provider(app, orgId);
        const foreign = (await debt(app, null, {}, {}, BOB)).id;
        const routes: Array<[string, (id: number) => ReturnType<typeof send>]> = [
          ['GET bill-payments.json', (id) => send(app, 'get', `${base(orgId)}/accounts/${id}/bill-payments.json`, ALICE)],
          ['POST payment.json', (id) => pay(app, orgId, id, '2026-01-05', { status: 'skipped' })],
          ['DELETE payment.json', (id) => undo(app, orgId, id, '2026-01-05')],
        ];

        for (const [, call] of routes) {
          const reference = await call(foreign).expect(404);
          const response = await call(fee.id).expect(404);

          expect(response.status).toBe(reference.status);
          expect(withoutTimestamp(response)).toEqual(withoutTimestamp(reference));
          expect(response.body).toEqual(NOT_FOUND_BODY);
        }
        expect(repos.billPayments.rows.some((row) => row.sourceAccountId === fee.id)).toBe(false);
        await repos.accounts.delete({ id: fee.id });
        await repos.accounts.delete({ id: foreign });
      });
    });
  });
});
