import type { DataSource } from 'typeorm';
import {
  ACCOUNTS,
  BILL_PAYMENTS,
  BILLS,
  insertAccount,
  insertBill,
  insertPayment,
  insertTransaction,
  TRANSACTIONS,
} from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import { columnInfo, indexColumns } from '../../support/database/integration/schema-inspection.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
  });

  describe('bank_provider_bills', () => {
    it('creates the columns and the (provider_account_id, due_date) index', async () => {
      expect(await columnInfo(ds, BILLS, 'provider_account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, BILLS, 'paying_account_id')).toMatchObject({ type: 'int', nullable: true });
      expect(await columnInfo(ds, BILLS, 'due_date')).toMatchObject({ type: 'date', nullable: true });
      expect(await columnInfo(ds, BILLS, 'expected_amount')).toMatchObject({ type: 'bigint', nullable: true });
      expect(await columnInfo(ds, BILLS, 'kind')).toMatchObject({ type: 'varchar(16)', nullable: false });
      for (const column of ['charge_frequency', 'due_day', 'due_month', 'bills_from', 'show_in_calendar']) {
        expect(await columnInfo(ds, BILLS, column)).toMatchObject({ nullable: true });
      }
      expect(await indexColumns(ds, BILLS, 'uq_bank_provider_bills_recurring_description')).toEqual([
        'provider_account_id',
        'recurring_description',
      ]);
      expect(await indexColumns(ds, BILLS, 'idx_bank_provider_bills_provider_kind_description')).toEqual([
        'provider_account_id',
        'kind',
        'description',
      ]);
      expect(await columnInfo(ds, BILLS, 'description')).toMatchObject({ type: 'varchar(255)', nullable: false });
      expect(await columnInfo(ds, BILLS, 'notes')).toMatchObject({ type: 'text', nullable: true });
      expect(await indexColumns(ds, BILLS, 'idx_bank_bills_provider_due')).toEqual(['provider_account_id', 'due_date']);
    });

    it('deletes the bills with their provider (CASCADE) and nulls a deleted paying account (SET NULL)', async () => {
      const provider = await insertAccount(ds, { userId: 1 }, 'Provider');
      const paying = await insertAccount(ds, { userId: 1 }, 'Checking');
      const kept = await insertAccount(ds, { userId: 1 }, 'Other provider');
      await insertBill(ds, provider);
      const keptBill = await insertBill(ds, kept, paying);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id IN (?, ?)`, [provider, paying]);

      expect(await ds.query(`SELECT id, paying_account_id AS payingId FROM ${BILLS}`)).toEqual([{ id: keptBill, payingId: null }]);
    });

    it('rejects a duplicate recurring description, but allows duplicate one-offs and a one-off sharing it', async () => {
      const provider = await insertAccount(ds, { userId: 1 }, 'Provider');
      const recurring = (description: string) =>
        ds.query(`INSERT INTO ${BILLS} (provider_account_id, kind, description, due_day) VALUES (?, 'recurring', ?, 5)`, [provider, description]);
      await recurring('Rent');

      await expect(recurring('Rent')).rejects.toThrow(/Duplicate entry/);
      await expect(recurring('Other')).resolves.toBeDefined();
      await expect(insertBill(ds, provider)).resolves.toBeGreaterThan(0);
      await expect(insertBill(ds, provider)).resolves.toBeGreaterThan(0);
      await expect(ds.query(`INSERT INTO ${BILLS} (provider_account_id, description) VALUES (?, 'Rent')`, [provider])).resolves.toBeDefined();
    });

    it('rejects a bill of an unknown provider', async () => {
      await expect(insertBill(ds, 999999)).rejects.toThrow(/foreign key constraint fails/);
    });
  });

  describe('bank_bill_payments', () => {
    it('creates the columns, the keys and the (source_account_id, due_date) index', async () => {
      expect(await columnInfo(ds, BILL_PAYMENTS, 'status')).toMatchObject({ type: 'varchar(16)', nullable: false });
      expect(await columnInfo(ds, BILL_PAYMENTS, 'paid_on')).toMatchObject({ type: 'date', nullable: true });
      expect(await columnInfo(ds, BILL_PAYMENTS, 'amount')).toMatchObject({ type: 'bigint', nullable: true });
      expect(await columnInfo(ds, BILL_PAYMENTS, 'derived_due_date')).toMatchObject({ type: 'date', nullable: true });
      expect(await indexColumns(ds, BILL_PAYMENTS, 'idx_bank_bill_payments_source_due')).toEqual(['source_account_id', 'due_date']);
      expect(await indexColumns(ds, BILL_PAYMENTS, 'uq_bank_bill_payments_bill')).toEqual(['bill_id']);
      expect(await indexColumns(ds, BILL_PAYMENTS, 'uq_bank_bill_payments_derived')).toEqual(['source_account_id', 'derived_due_date']);
    });

    it('adds provider_bill_id with an index and a cascade FK, and enforces the provider-bill key', async () => {
      expect(await columnInfo(ds, BILL_PAYMENTS, 'provider_bill_id')).toMatchObject({ type: 'int', nullable: true });
      expect(await indexColumns(ds, BILL_PAYMENTS, 'idx_bank_bill_payments_provider_bill')).toEqual(['provider_bill_id']);
      expect(await indexColumns(ds, BILL_PAYMENTS, 'uq_bank_bill_payments_provider_bill')).toEqual([
        'provider_bill_id',
        'provider_bill_due_date',
      ]);
      const provider = await insertAccount(ds, { userId: 1 }, 'Provider');
      const bill = await insertBill(ds, provider);
      await insertPayment(ds, { source_account_id: provider, provider_bill_id: bill });

      await expect(insertPayment(ds, { source_account_id: provider, provider_bill_id: bill })).rejects.toThrow(/Duplicate entry/);
      await expect(insertPayment(ds, { source_account_id: provider, provider_bill_id: bill, due_date: '2026-04-10' })).resolves.toBeGreaterThan(0);
      await expect(insertPayment(ds, { source_account_id: provider, provider_bill_id: 999999 })).rejects.toThrow(/foreign key constraint fails/);
    });

    it('narrows the debt key: provider-bill rows do not collide with an id-less row, and cascade with their bill', async () => {
      const provider = await insertAccount(ds, { userId: 1 }, 'Provider');
      const bill = await insertBill(ds, provider);
      await insertPayment(ds, { source_account_id: provider });
      await expect(insertPayment(ds, { source_account_id: provider, provider_bill_id: bill })).resolves.toBeGreaterThan(0);
      await expect(insertPayment(ds, { source_account_id: provider })).rejects.toThrow(/Duplicate entry/);

      await ds.query(`DELETE FROM ${BILLS} WHERE id = ?`, [bill]);

      expect(await ds.query(`SELECT provider_bill_id AS pb FROM ${BILL_PAYMENTS}`)).toEqual([{ pb: null }]);
    });

    it('rejects two derived payments for the same account and nominal date', async () => {
      const source = await insertAccount(ds, { userId: 1 }, 'Loan');
      await insertPayment(ds, { source_account_id: source });

      await expect(insertPayment(ds, { source_account_id: source })).rejects.toThrow(/Duplicate entry/);
      await expect(insertPayment(ds, { source_account_id: source, due_date: '2026-04-10' })).resolves.toBeGreaterThan(0);
    });

    it('allows one-off payments of different bills on the same provider and date, but one per bill', async () => {
      const provider = await insertAccount(ds, { userId: 1 }, 'Provider');
      const first = await insertBill(ds, provider);
      const second = await insertBill(ds, provider);
      await insertPayment(ds, { source_account_id: provider });

      await insertPayment(ds, { source_account_id: provider, bill_id: first });
      await expect(insertPayment(ds, { source_account_id: provider, bill_id: second })).resolves.toBeGreaterThan(0);
      await expect(insertPayment(ds, { source_account_id: provider, bill_id: first, due_date: '2026-05-01' })).rejects.toThrow(
        /Duplicate entry/,
      );
    });

    it('cascades from the source account and the bill, and nulls the paying account and transactions', async () => {
      const source = await insertAccount(ds, { userId: 1 }, 'Provider');
      const paying = await insertAccount(ds, { userId: 1 }, 'Checking');
      const bill = await insertBill(ds, source);
      await insertTransaction(ds, source);
      const [{ id: transactionId }]: Array<{ id: number }> = await ds.query(`SELECT id FROM ${TRANSACTIONS}`);
      const kept = await insertPayment(ds, {
        source_account_id: source,
        status: 'paid',
        paid_on: '2026-03-10',
        amount: 5000,
        paying_account_id: paying,
        payment_transaction_id: transactionId,
        withdrawal_transaction_id: transactionId,
        charge_transaction_id: transactionId,
      });
      await insertPayment(ds, { source_account_id: source, bill_id: bill });

      await ds.query(`DELETE FROM ${BILLS} WHERE id = ?`, [bill]);
      await ds.query(`DELETE FROM ${TRANSACTIONS} WHERE id = ?`, [transactionId]);
      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [paying]);

      expect(await ds.query(
        `SELECT id, paying_account_id AS paying, payment_transaction_id AS p, withdrawal_transaction_id AS w,
                charge_transaction_id AS c FROM ${BILL_PAYMENTS}`,
      )).toEqual([{ id: kept, paying: null, p: null, w: null, c: null }]);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [source]);
      expect(await ds.query(`SELECT id FROM ${BILL_PAYMENTS}`)).toEqual([]);
    });
  });
});
