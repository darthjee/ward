import type { DataSource, Repository } from 'typeorm';
import { PayingAccountResolver } from '../../../src/bank/accounts/paying-account.resolver.js';
import type { BillPaymentWriter } from '../../../src/bank/bills/bill-payment.writer.js';
import { BillService } from '../../../src/bank/bills/bill.service.js';
import type { Account } from '../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../src/bank/entities/bill-payment.entity.js';
import { ProviderBill } from '../../../src/bank/entities/provider-bill.entity.js';
import type { Transaction } from '../../../src/bank/entities/transaction.entity.js';
import { ProviderBillResolver } from '../../../src/bank/provider-bills/provider-bill.resolver.js';
import { ProviderBillService } from '../../../src/bank/provider-bills/provider-bill.service.js';
import { ALICE, insertAccount, PAID, settle, useBillPaymentsSetup } from '../../support/bank/bills/bill-payments-setup.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

describe('bill payment writes (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  const setup = useBillPaymentsSetup(dataSource);
  let ds: DataSource;
  let accounts: Repository<Account>;
  let payments: Repository<BillPayment>;
  let transactions: Repository<Transaction>;
  let bills: Repository<ProviderBill>;
  let writer: BillPaymentWriter;

  beforeAll(() => {
    ds = dataSource();
    ({ accounts, payments, transactions, bills, writer } = setup());
  });

  describe('races past the pre-checks (row locks)', () => {
    it('lets one of two concurrent pays of a card statement win, the other answering 409 with no partial rows', async () => {
      const paying = await insertAccount(accounts, 'regular');

      for (let round = 0; round < 5; round += 1) {
        const visa = await insertAccount(accounts, 'credit_card');
        const target = { sourceAccountId: visa.id, billId: null, providerBillId: null, nominal: '2026-01-15', label: 'Card', currency: 'BRL' };
        const command = { ...PAID, recordCharge: false, payingAccountId: paying.id };

        const results = await Promise.allSettled([writer.record(ALICE, target, command), writer.record(ALICE, target, command)]);

        expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
        const lost = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
        expect(lost?.reason).toMatchObject({ status: 409 });
        expect(await payments.countBy({ sourceAccountId: visa.id })).toBe(1);
        expect(await transactions.countBy({ accountId: visa.id })).toBe(1);
      }

      expect(await transactions.countBy({ accountId: paying.id })).toBe(5);
    });

    async function insertBill(providerId: number, payingId: number): Promise<ProviderBill> {
      return bills.save(bills.create({
        providerAccountId: providerId,
        payingAccountId: payingId,
        kind: 'one_off',
        dueDate: '2026-01-20',
        expectedAmount: 1000n,
        description: 'IPVA',
        notes: null,
      }));
    }

    const oneOff = (bill: ProviderBill) =>
      ({ sourceAccountId: bill.providerAccountId, billId: bill.id, providerBillId: null, nominal: bill.dueDate as string, label: bill.description, currency: 'BRL' });

    it('re-validates the paying account inside the transaction: archived meanwhile → 422, nothing written', async () => {
      const provider = await insertAccount(accounts, 'provider_expense');
      const paying = await insertAccount(accounts, 'regular');
      await accounts.update({ id: paying.id }, { archivedAt: new Date() });

      await expect(writer.record(
        ALICE,
        { sourceAccountId: provider.id, billId: null, providerBillId: null, nominal: '2026-01-05', label: 'Fee', currency: 'BRL' },
        { ...PAID, payingAccountId: paying.id },
      )).rejects.toMatchObject({ status: 422 });

      expect(await transactions.count()).toBe(0);
      expect(await payments.count()).toBe(0);
    });

    it('waits on a bill locked by a concurrent delete, then answers 404 instead of an FK error', async () => {
      const provider = await insertAccount(accounts, 'provider_expense');
      const paying = await insertAccount(accounts, 'regular');
      const bill = await insertBill(provider.id, paying.id);
      const runner = ds.createQueryRunner();
      await runner.startTransaction();
      await runner.manager.getRepository(ProviderBill).findOne({ where: { id: bill.id }, lock: { mode: 'pessimistic_write' } });

      const paid = writer.record(ALICE, oneOff(bill), { ...PAID, payingAccountId: paying.id });
      const outcome = paid.then(() => 'written', (error: { status?: number }) => error.status);
      await settle();
      await runner.manager.getRepository(ProviderBill).delete({ id: bill.id });
      await runner.commitTransaction();
      await runner.release();

      expect(await outcome).toBe(404);
      expect(await transactions.count()).toBe(0);
      expect(await payments.count()).toBe(0);
    });

    it('makes a delete wait for a concurrent pay of the bill, then answer 409 keeping the payment', async () => {
      const provider = await insertAccount(accounts, 'provider_expense');
      const paying = await insertAccount(accounts, 'regular');
      const bill = await insertBill(provider.id, paying.id);
      const service = new BillService(bills, accounts, payments, new PayingAccountResolver(accounts));
      const runner = ds.createQueryRunner();
      await runner.startTransaction();
      await runner.manager.getRepository(ProviderBill).findOne({ where: { id: bill.id }, lock: { mode: 'pessimistic_write' } });

      const outcome = service.delete(ALICE, bill.id).then(() => 'deleted', (error: { status?: number }) => error.status);
      await settle();
      await runner.manager.getRepository(BillPayment).save(runner.manager.getRepository(BillPayment).create({
        sourceAccountId: provider.id,
        billId: bill.id,
        dueDate: bill.dueDate as string,
        status: 'paid',
        paidOn: '2026-01-12',
        amount: 1000n,
        payingAccountId: paying.id,
        paymentTransactionId: null,
        withdrawalTransactionId: null,
        chargeTransactionId: null,
      }));
      await runner.commitTransaction();
      await runner.release();

      expect(await outcome).toBe(409);
      expect(await bills.count()).toBe(1);
      expect(await payments.count()).toBe(1);
    });

    describe('recurring provider bills', () => {
      async function insertRecurring(providerId: number, description: string): Promise<ProviderBill> {
        return bills.save(bills.create({
          providerAccountId: providerId,
          payingAccountId: null,
          kind: 'recurring',
          dueDate: null,
          expectedAmount: 1000n,
          description,
          notes: null,
          chargeFrequency: 'monthly',
          dueDay: 5,
          billsFrom: '2026-01-01',
          showInCalendar: true,
        }));
      }

      const recurring = (bill: ProviderBill) =>
        ({ sourceAccountId: bill.providerAccountId, billId: null, providerBillId: bill.id, nominal: '2026-01-05', label: bill.description, currency: 'BRL' });

      it('waits on a recurring bill locked by a concurrent delete, then answers 404', async () => {
        const provider = await insertAccount(accounts, 'provider_expense');
        const paying = await insertAccount(accounts, 'regular');
        const bill = await insertRecurring(provider.id, 'Plan');
        const runner = ds.createQueryRunner();
        await runner.startTransaction();
        await runner.manager.getRepository(ProviderBill).findOne({ where: { id: bill.id }, lock: { mode: 'pessimistic_write' } });

        const outcome = writer.record(ALICE, recurring(bill), { ...PAID, payingAccountId: paying.id })
          .then(() => 'written', (error: { status?: number }) => error.status);
        await settle();
        await runner.manager.getRepository(ProviderBill).delete({ id: bill.id });
        await runner.commitTransaction();
        await runner.release();

        expect(await outcome).toBe(404);
        expect(await payments.count()).toBe(0);
      });

      it('never deadlocks a bill PATCH against a pay of the same bill', async () => {
        const service = new ProviderBillService(bills, new ProviderBillResolver(bills, accounts), new PayingAccountResolver(accounts));
        const paying = await insertAccount(accounts, 'regular');

        for (let round = 0; round < 5; round += 1) {
          const provider = await insertAccount(accounts, 'provider_expense');
          const bill = await insertRecurring(provider.id, 'Plan');
          const results = await Promise.allSettled([
            writer.record(ALICE, recurring(bill), { ...PAID, payingAccountId: paying.id }),
            service.update(ALICE, bill.id, { due_day: 6 } as never),
          ]);

          results.forEach((result) => {
            if (result.status === 'rejected') {
              expect((result.reason as { status?: number }).status).toBeGreaterThanOrEqual(400);
            }
          });
          expect(results.filter(({ status }) => status === 'fulfilled').length).toBeGreaterThanOrEqual(1);
        }
      });

      it('pays two bills of one provider concurrently, each under its own row', async () => {
        const provider = await insertAccount(accounts, 'provider_expense');
        const paying = await insertAccount(accounts, 'regular');
        const first = await insertRecurring(provider.id, 'Plan A');
        const second = await insertRecurring(provider.id, 'Plan B');

        const results = await Promise.all([first, second].map((bill) =>
          writer.record(ALICE, recurring(bill), { ...PAID, payingAccountId: paying.id })));

        expect(results.map(({ providerBillId }) => providerBillId).sort()).toEqual([first.id, second.id].sort());
        expect(await payments.count()).toBe(2);
        expect(await transactions.count()).toBe(6);
      });
    });
  });
});
