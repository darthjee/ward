import type { DataSource, Repository } from 'typeorm';
import { PayingAccountResolver } from '../../../src/bank/accounts/paying-account.resolver.js';
import { BillPaymentWriter } from '../../../src/bank/bills/bill-payment.writer.js';
import type { Account } from '../../../src/bank/entities/account.entity.js';
import type { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import { Reconciliation } from '../../../src/bank/entities/reconciliation.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { Transfer } from '../../../src/bank/entities/transfer.entity.js';
import type { ReconciliationQuery } from '../../../src/bank/reconciliations/reconciliation.query.js';
import { ALICE, insertAccount, PAID, settle, useBillPaymentsSetup } from '../../support/bank/bills/bill-payments-setup.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

describe('bill payment writes (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  const setup = useBillPaymentsSetup(dataSource);
  let ds: DataSource;
  let accounts: Repository<Account>;
  let payments: Repository<BillPayment>;
  let transactions: Repository<Transaction>;
  let writer: BillPaymentWriter;
  let reconciliation: ReconciliationQuery;

  beforeAll(() => {
    ds = dataSource();
    ({ accounts, payments, transactions, writer, reconciliation } = setup());
  });

  it('writes the row and its transactions, and undo removes them', async () => {
    const provider = await insertAccount(accounts, 'provider_expense');
    const paying = await insertAccount(accounts, 'regular');
    const target = { sourceAccountId: provider.id, billId: null, providerBillId: null, nominal: '2026-01-05', label: 'Fee', currency: 'BRL' };

    const row = await writer.record(ALICE, target, { ...PAID, payingAccountId: paying.id });

    expect(await transactions.count()).toBe(3);
    expect((await payments.findOneByOrFail({ id: row.id })).dueDate).toBe('2026-01-05');
    await writer.remove(row);
    expect(await transactions.count()).toBe(0);
    expect(await payments.count()).toBe(0);
    expect(await ds.getRepository(Transfer).count()).toBe(0);
  });

  describe('the linked pair', () => {
    async function pay(recordCharge: boolean) {
      const provider = await insertAccount(accounts, 'provider_expense');
      const paying = await insertAccount(accounts, 'regular');
      const target = { sourceAccountId: provider.id, billId: null, providerBillId: null, nominal: '2026-01-05', label: 'Fee', currency: 'BRL' };
      const row = await writer.record(ALICE, target, { ...PAID, recordCharge, payingAccountId: paying.id });

      return { row };
    }

    it('links the payment and the withdrawal to one transfer row and leaves the charge out', async () => {
      const { row } = await pay(true);

      const [payment, withdrawal, charge] = await Promise.all([row.paymentTransactionId, row.withdrawalTransactionId, row.chargeTransactionId]
        .map((id) => transactions.findOneByOrFail({ id: id as number })));
      expect(payment.transferId).not.toBeNull();
      expect(withdrawal.transferId).toBe(payment.transferId);
      expect(charge.transferId).toBeNull();
      expect(await ds.getRepository(Transfer).count()).toBe(1);
    });

    it('removes the transfer row on undo without tripping the RESTRICT FK', async () => {
      const { row } = await pay(false);

      await writer.remove(row);

      expect(await ds.getRepository(Transfer).count()).toBe(0);
      expect(await transactions.count()).toBe(0);
    });

    it('serializes an undo behind a holder of the transfer row lock', async () => {
      const { row } = await pay(true);
      const transferId = (await transactions.findOneByOrFail({ id: row.paymentTransactionId as number })).transferId as number;
      const runner = ds.createQueryRunner();
      await runner.startTransaction();
      await runner.manager.getRepository(Transfer).findOne({ where: { id: transferId }, lock: { mode: 'pessimistic_write' } });

      let done = false;
      const undone = writer.remove(row).then(() => {
        done = true;
      });
      await settle();
      expect(done).toBe(false);
      await runner.commitTransaction();
      await runner.release();
      await undone;

      expect(await ds.getRepository(Transfer).count()).toBe(0);
      expect(await payments.count()).toBe(0);
    });

    it('undoes an unlinked (pre-backfill) payment as before', async () => {
      const { row } = await pay(true);
      const { transferId } = await transactions.findOneByOrFail({ id: row.paymentTransactionId as number });
      await transactions.update({ id: row.paymentTransactionId as number }, { transferId: null });
      await transactions.update({ id: row.withdrawalTransactionId as number }, { transferId: null });
      await ds.getRepository(Transfer).delete({ id: transferId as number });

      await writer.remove(row);

      expect(await transactions.count()).toBe(0);
      expect(await payments.count()).toBe(0);
    });
  });

  describe('undo under the reconciliation locks', () => {
    const insertStatement = (accountId: number, reconciledAt: Date | null) =>
      ds.getRepository(Reconciliation).save(ds.getRepository(Reconciliation).create({
        accountId,
        statementDate: '2026-01-31',
        statementBalance: 0n,
        reconciledAt,
      }));

    async function pay() {
      const provider = await insertAccount(accounts, 'provider_expense');
      const paying = await insertAccount(accounts, 'regular');
      const target = { sourceAccountId: provider.id, billId: null, providerBillId: null, nominal: '2026-01-05', label: 'Fee', currency: 'BRL' };
      const row = await writer.record(ALICE, target, { ...PAID, payingAccountId: paying.id });

      return { provider, paying, row };
    }

    it('refuses the undo and deletes nothing when one linked row is cleared', async () => {
      const { paying, row } = await pay();
      const finished = await insertStatement(paying.id, new Date());
      await transactions.update({ id: row.withdrawalTransactionId as number }, { reconciliationId: finished.id });

      await expect(writer.remove(row)).rejects.toMatchObject({ status: 409 });

      expect(await transactions.count()).toBe(3);
      expect(await payments.count()).toBe(1);
    });

    it('deletes a ticked row with the rest, and the tick goes with it', async () => {
      const { paying, row } = await pay();
      const open = await insertStatement(paying.id, null);
      await transactions.update({ id: row.withdrawalTransactionId as number }, { reconciliationId: open.id });

      await writer.remove(row);

      expect(await transactions.count()).toBe(0);
      expect(await transactions.countBy({ reconciliationId: open.id })).toBe(0);
      expect(await payments.count()).toBe(0);
    });
  });

  describe('a credit-card pair under the reconciliation locks', () => {
    const insertStatement = (accountId: number, reconciledAt: Date | null) =>
      ds.getRepository(Reconciliation).save(ds.getRepository(Reconciliation).create({
        accountId,
        statementDate: '2026-01-31',
        statementBalance: 0n,
        reconciledAt,
      }));

    async function pay() {
      const visa = await insertAccount(accounts, 'credit_card');
      const paying = await insertAccount(accounts, 'regular');
      const target = { sourceAccountId: visa.id, billId: null, providerBillId: null, nominal: '2026-01-15', label: 'Card', currency: 'BRL' };
      const row = await writer.record(ALICE, target, { ...PAID, recordCharge: false, payingAccountId: paying.id });

      return { visa, row };
    }

    it('writes only the linked pair, and refuses the undo once the card row is cleared', async () => {
      const { visa, row } = await pay();
      expect(await transactions.count()).toBe(2);
      expect(row.chargeTransactionId).toBeNull();
      const finished = await insertStatement(visa.id, new Date());
      await transactions.update({ id: row.paymentTransactionId as number }, { reconciliationId: finished.id });

      await expect(writer.remove(row)).rejects.toMatchObject({ status: 409 });

      expect(await transactions.count()).toBe(2);
      expect(await payments.count()).toBe(1);
    });

    it('undoes a ticked pair, transfer row included', async () => {
      const { visa, row } = await pay();
      const open = await insertStatement(visa.id, null);
      await transactions.update({ id: row.paymentTransactionId as number }, { reconciliationId: open.id });

      await writer.remove(row);

      expect(await transactions.count()).toBe(0);
      expect(await payments.count()).toBe(0);
      expect(await ds.getRepository(Transfer).count()).toBe(0);
    });
  });

  it('rolls the transactions back when the payment row hits the unique key (race past the pre-check)', async () => {
    const provider = await insertAccount(accounts, 'provider_expense');
    const paying = await insertAccount(accounts, 'regular');
    await payments.save(payments.create({
      sourceAccountId: provider.id,
      billId: null,
      dueDate: '2026-01-05',
      status: 'skipped',
      paidOn: null,
      amount: null,
      payingAccountId: null,
      paymentTransactionId: null,
      withdrawalTransactionId: null,
      chargeTransactionId: null,
    }));
    // A repository whose pre-check misses the existing row, as in a concurrent request.
    const racing = Object.assign(Object.create(payments) as Repository<BillPayment>, { findOneBy: async () => null });
    const racingWriter = new BillPaymentWriter(racing, new PayingAccountResolver(accounts), reconciliation);

    await expect(racingWriter.record(
      ALICE,
      { sourceAccountId: provider.id, billId: null, providerBillId: null, nominal: '2026-01-05', label: 'Fee', currency: 'BRL' },
      { ...PAID, payingAccountId: paying.id },
    )).rejects.toMatchObject({ status: 409 });

    expect(await transactions.count()).toBe(0);
    expect(await payments.count()).toBe(1);
  });
});
