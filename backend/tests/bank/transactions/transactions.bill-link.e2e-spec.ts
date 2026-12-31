import type { INestApplication } from '@nestjs/common';
import { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import {
  archive,
  card,
  createBill,
  debt,
  paid,
  pay,
  payBill,
  provider,
  regular,
  spend,
  undo,
  undoBill,
} from '../../support/bank/bills/bill-payments.fixtures.js';
import { billOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
import {
  ADMIN,
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  send,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { reconciliationClient } from '../../support/bank/reconciliations/reconciliation-e2e.js';
import { transactionPath } from '../../support/bank/transactions/transactions-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/bills/card-statement-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-card-statement-balances.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The `bill` key of the ledger and of the transaction writes: the bill or debt occurrence whose
// payment created a transaction.

interface Row {
  id: number;
  bill?: unknown;
  payment_generated: boolean;
}

describe('transaction bill link (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: (userId: string, orgId: number, role: OrgRole) => void;

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const ledger = async (accountId: number, user = ALICE) =>
      (await send(app, 'get', transactionPath(base(orgId), accountId), user).expect(200)).body as { transactions: Row[]; opening: object };
    const billsOf = async (accountId: number) => (await ledger(accountId)).transactions.map((row) => row.bill);
    const idsOf = (accountId: number) => repos.transactions.rows.filter((row) => row.accountId === accountId).map((row) => row.id);
    const patch = (accountId: number, id: number, body: Body, user = ALICE) =>
      send(app, 'patch', transactionPath(base(orgId), accountId, id), user, body);
    const remove = (accountId: number, id: number) => send(app, 'delete', transactionPath(base(orgId), accountId, id), ALICE);
    const update = (path: string, body: Body) => send(app, 'patch', `${base(orgId)}/${path}`, ALICE, body).expect(200);
    const link = (kind: string, id: number, description: unknown, dueDate: string) => ({ kind, id, description, due_date: dueDate });

    // A recurring provider bill paid for January: payment and charge on the provider, withdrawal on checking.
    async function recurring() {
      const checking = await regular(app, orgId);
      const fee = await provider(app, orgId);
      const billId = billOf(repos, fee.id);
      await payBill(app, orgId, billId, '2026-01-05', paid(checking.id)).expect(201);
      const [withdrawal] = idsOf(checking.id);
      const charge = repos.transactions.rows.find((row) => row.accountId === fee.id && row.amount < 0n)!.id;
      const payment = repos.transactions.rows.find((row) => row.accountId === fee.id && row.amount > 0n)!.id;
      const expected = link('provider_bill', billId, fee.name, '2026-01-05');

      return { checking, fee, billId, withdrawal, charge, payment, expected };
    }

    async function loanPaid() {
      const checking = await regular(app, orgId);
      const loan = await debt(app, orgId);
      await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);
      const expected = link('debt', loan.id, loan.name, '2026-01-10');

      return { checking, loan, expected };
    }

    describe('sources', () => {
      it('shows one link on the payment, withdrawal and charge rows of a recurring bill, none on the opening row', async () => {
        const { checking, fee, expected } = await recurring();

        await expect(billsOf(fee.id)).resolves.toEqual([expected, expected]);
        await expect(billsOf(checking.id)).resolves.toEqual([expected]);
        expect((await ledger(fee.id)).opening).not.toHaveProperty('bill');
      });

      it('links a one-off bill payment', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const bill = await createBill(app, orgId, fee.id, checking.id);
        await send(app, 'post', `${base(orgId)}/bills/${bill.id}/payment.json`, ALICE, paid(checking.id)).expect(201);
        const expected = link('bill', bill.id, 'IPVA', '2026-01-20');

        await expect(billsOf(fee.id)).resolves.toEqual([expected, expected]);
        await expect(billsOf(checking.id)).resolves.toEqual([expected]);
      });

      it('links a debt payment to the debt account on both sides', async () => {
        const { checking, loan, expected } = await loanPaid();

        await expect(billsOf(loan.id)).resolves.toEqual([expected]);
        await expect(billsOf(checking.id)).resolves.toEqual([expected]);
      });

      it('answers null for card statement, ordinary and skipped occurrences', async () => {
        const checking = await regular(app, orgId);
        const visa = await card(app, orgId);
        const loan = await debt(app, orgId);
        await spend(app, orgId, visa.id, '2026-01-02', '-100.00');
        await spend(app, orgId, checking.id, '2026-01-03', '-1.00');
        await pay(app, orgId, visa.id, '2026-01-15', paid(checking.id)).expect(201);
        await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(201);

        const rows = [...(await ledger(checking.id)).transactions, ...(await ledger(visa.id)).transactions];

        expect(rows.map((row) => row.bill)).toEqual([null, null, null, null]);
        expect(rows.filter((row) => row.payment_generated)).toHaveLength(2);
        await expect(billsOf(loan.id)).resolves.toEqual([]);
      });
    });

    describe('writes', () => {
      it('answers bill: null on create, transfers.json and the transfer link', async () => {
        const checking = await regular(app, orgId);
        const savings = await regular(app, orgId);
        const create = async (accountId: number, amount: string) =>
          (await spend(app, orgId, accountId, '2026-01-02', amount)).body as Row;

        const out = await create(checking.id, '-5.00');
        const into = await create(savings.id, '5.00');
        const linked = await send(app, 'post', `${base(orgId)}/accounts/${checking.id}/transactions/${out.id}/transfer.json`, ALICE, {
          counterpart_transaction_id: into.id,
        }).expect(201);
        const transfer = await send(app, 'post', `${base(orgId)}/accounts/${checking.id}/transfers.json`, ALICE, {
          destination_account_id: savings.id, date: '2026-01-03', amount: '1.00', description: 'Move',
        }).expect(201);

        const { source, destination } = linked.body.transfer ?? linked.body;
        [out, into, source, destination, transfer.body.transfer.source, transfer.body.transfer.destination]
          .forEach((row) => expect(row).toHaveProperty('bill', null));
      });

      it('answers the link on the PATCH of a charge and of both sides of a pair, mirrored amounts included', async () => {
        const { checking, fee, withdrawal, charge, payment, expected } = await recurring();

        for (const [accountId, id, body] of [
          [fee.id, charge, { description: 'Edited' }],
          [fee.id, payment, { description: 'Edited' }],
          [checking.id, withdrawal, { amount: '-480.00' }],
        ] as Array<[number, number, Body]>) {
          expect((await patch(accountId, id, body).expect(200)).body.bill).toEqual(expected);
        }
      });

      it('keeps the other two links after a charge delete, and refuses a pair delete', async () => {
        const { checking, fee, withdrawal, charge, expected } = await recurring();

        await remove(fee.id, charge).expect(204);
        const refused = await remove(checking.id, withdrawal).expect(409);

        expect(refused.body.error.code).toBe('BILL_PAYMENT_TRANSACTION');
        await expect(billsOf(fee.id)).resolves.toEqual([expected]);
        await expect(billsOf(checking.id)).resolves.toEqual([expected]);
      });

      it('leaves no linked row after an undo', async () => {
        const { checking, fee, billId } = await recurring();
        const { loan, checking: other } = await loanPaid();

        await undoBill(app, orgId, billId, '2026-01-05').expect(204);
        await undo(app, orgId, loan.id, '2026-01-10').expect(204);

        for (const account of [checking, fee, loan, other]) {
          await expect(billsOf(account.id)).resolves.toEqual([]);
        }
      });

      it('keeps bill on a cleared row and on a charge sent to the accountant', async () => {
        const { checking, fee, withdrawal, charge, expected } = await recurring();
        const api = reconciliationClient(app, orgId);
        const statement = (await api.start(checking.id, { statement_date: '2026-01-31', statement_balance: '-490.00' }).expect(201)).body.id;
        await api.ticks(checking.id, statement, { tick: [withdrawal] }).expect(200);
        await api.finish(checking.id, statement).expect(200);
        await send(app, 'post', `${base(orgId)}/accountant/mark-sent.json`, ALICE, { transaction_ids: [charge] }).expect(200);

        expect((await ledger(checking.id)).transactions[0]).toMatchObject({ reconciliation: { status: 'finished' }, bill: expected });
        expect((await ledger(fee.id)).transactions.find((row) => row.id === charge))
          .toMatchObject({ sent_to_accountant_at: expect.any(String), bill: expected });
        expect((await patch(checking.id, withdrawal, { description: 'Cleared' }).expect(200)).body.bill).toEqual(expected);
      });
    });

    describe('source changes', () => {
      it('shows the new description of a renamed bill and debt', async () => {
        const { fee, billId, expected } = await recurring();
        const { loan, expected: loanLink } = await loanPaid();

        await update(`provider-bills/${billId}.json`, { description: 'Fibre' });
        await update(`accounts/${loan.id}.json`, { name: `${loan.name} renamed` });

        await expect(billsOf(fee.id)).resolves.toContainEqual({ ...expected, description: 'Fibre' });
        await expect(billsOf(loan.id)).resolves.toEqual([{ ...loanLink, description: `${loan.name} renamed` }]);
      });

      it('keeps the paid due date after a recurring schedule edit, off-schedule and archived sources staying linked', async () => {
        const { fee, billId, expected } = await recurring();
        const { loan, expected: loanLink } = await loanPaid();

        await update(`provider-bills/${billId}.json`, { due_day: 20 });
        await update(`accounts/${loan.id}.json`, { debt: { due_day: 25 } });
        await expect(billsOf(loan.id)).resolves.toEqual([loanLink]);
        await archive(app, orgId, fee.id);
        await archive(app, orgId, loan.id);

        await expect(billsOf(fee.id)).resolves.toEqual([expected, expected]);
        await expect(billsOf(loan.id)).resolves.toEqual([loanLink]);
      });

      it('moves due_date after a one-off due date edit', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const bill = await createBill(app, orgId, fee.id, checking.id);
        await send(app, 'post', `${base(orgId)}/bills/${bill.id}/payment.json`, ALICE, paid(checking.id)).expect(201);

        await update(`bills/${bill.id}.json`, { due_date: '2026-02-20', description: 'IPTU' });

        await expect(billsOf(checking.id)).resolves.toEqual([link('bill', bill.id, 'IPTU', '2026-02-20')]);
      });
    });
  });

  describe('isolation', () => {
    const foreignPayment = (sourceAccountId: number, transactionId: number): void => {
      repos.billPayments.rows.push(Object.assign(new BillPayment(), {
        id: repos.billPayments.rows.length + 1000, sourceAccountId, billId: null, providerBillId: null,
        dueDate: '2026-01-10', paymentTransactionId: transactionId,
      }));
    };
    const firstRow = async (orgId: number | null, accountId: number, user = ALICE) =>
      (await send(app, 'get', transactionPath(base(orgId), accountId), user).expect(200)).body.transactions[0] as Row;

    it.each([
      ['another user', null, null, BOB],
      ['another organization', ALICE_ORG, BOB_ORG, BOB],
      ['the personal context of the same user', ALICE_ORG, null, ALICE],
    ])('ignores a bill payment of %s referencing the row', async (_label, orgId, foreignOrg, foreignUser) => {
      const checking = await regular(app, orgId);
      const loan = await debt(app, foreignOrg, {}, {}, foreignUser);
      const id = (await spend(app, orgId, checking.id, '2026-01-02', '-1.00')).body.id as number;
      foreignPayment(loan.id, id);

      await expect(firstRow(orgId, checking.id)).resolves.toMatchObject({ bill: null, payment_generated: false });
      expect((await send(app, 'patch', transactionPath(base(orgId), checking.id, id), ALICE, { description: 'Tea' }).expect(200)).body)
        .toMatchObject({ bill: null });
    });

    it('shows the link to an organization user, who still cannot edit; outsiders and admins get 404', async () => {
      const member = '21';
      seedMembership(member, ALICE_ORG, OrgRole.USER);
      const checking = await regular(app, ALICE_ORG);
      const loan = await debt(app, ALICE_ORG);
      await pay(app, ALICE_ORG, loan.id, '2026-01-10', paid(checking.id)).expect(201);
      const row = await firstRow(ALICE_ORG, checking.id, member);

      expect(row.bill).toMatchObject({ kind: 'debt', id: loan.id });
      await send(app, 'patch', transactionPath(base(ALICE_ORG), checking.id, row.id), member, { description: 'Tea' }).expect(403);
      await send(app, 'get', transactionPath(base(ALICE_ORG), checking.id), BOB).expect(404);
      await send(app, 'get', transactionPath(base(ALICE_ORG), checking.id), ADMIN, undefined, true).expect(404);
      await send(app, 'get', transactionPath(base(null), checking.id), ALICE).expect(404);
    });
  });
});
