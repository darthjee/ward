import type { DataSource } from 'typeorm';
import { ALTER_BILLS_SQL, BankExpandProviderBills20261117120025 } from '../../../src/database/migrations/20261117120025-bank-expand-provider-bills.js';
import { BankContractProviderBills20261120120026 } from '../../../src/database/migrations/20261120120026-bank-contract-provider-bills.js';
import {
  ACCOUNTS,
  BILL_PAYMENTS,
  BILLS,
  DEBT_DETAILS,
  insertAccount,
  insertBill,
  insertPayment,
  OLD_BILLS,
  PROVIDER_EXPENSE_DETAILS,
} from '../../support/database/integration/bank-seed.js';
import { columnInfo, indexColumns, tableNames } from '../../support/database/integration/schema-inspection.js';
import { createTestDataSource, resetDatabase, runMigrationsUpTo } from '../../support/database/integration/test-data-source.js';

describe('bank schema (MySQL)', () => {
  let ds: DataSource;

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await ds.runMigrations();
  });

  afterAll(async () => {
    await ds.destroy();
  });

  describe('expand provider bills', () => {
    const PROVIDER_COLUMNS = '(user_id, type, name, currency, opening_date, archived_at)';

    async function seedProvider(
      name: string,
      details: Record<string, unknown> = {},
      archived = false,
      type = 'provider_expense',
    ): Promise<number> {
      const account: { insertId: number } = await ds.query(
        `INSERT INTO ${ACCOUNTS} ${PROVIDER_COLUMNS} VALUES (1, ?, ?, 'BRL', '2026-01-01', ?)`,
        [type, name, archived ? new Date() : null],
      );
      const row = { account_id: account.insertId, ...details };
      const table = type === 'provider_expense' ? PROVIDER_EXPENSE_DETAILS : DEBT_DETAILS;
      await ds.query(
        `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`,
        Object.values(row),
      );
      return account.insertId;
    }

    const seedPayment = (source: number, dueDate: string): Promise<unknown> =>
      ds.query(`INSERT INTO ${BILL_PAYMENTS} (source_account_id, bill_id, due_date, status) VALUES (?, NULL, ?, 'skipped')`, [source, dueDate]);

    const recurringBills = (): Promise<Array<Record<string, unknown>>> =>
      ds.query(
        `SELECT provider_account_id AS provider, description, kind, expected_amount AS expected, charge_frequency AS frequency,
                due_day AS dueDay, due_month AS dueMonth, DATE_FORMAT(bills_from, '%Y-%m-%d') AS billsFrom,
                show_in_calendar AS shown, due_date AS dueDate
           FROM ${BILLS} WHERE kind = 'recurring' ORDER BY provider_account_id`,
      );

    beforeEach(async () => {
      await resetDatabase(ds);
      await runMigrationsUpTo(ds, 'AuthAddUsersLocale20261113120024');
    });

    describe('backfill', () => {
      it('creates one recurring bill per scheduled provider, archived included, with copied fields', async () => {
        const active = await seedProvider('Rent', { due_day: 5, expected_amount: 20000, charge_frequency: 'yearly', due_month: 3, bills_from: '2026-01-01' });
        const archived = await seedProvider('Old', { due_day: 9, show_in_calendar: 0 }, true);

        await ds.runMigrations();

        expect(await recurringBills()).toEqual([
          { provider: active, description: 'Rent', kind: 'recurring', expected: '20000', frequency: 'yearly', dueDay: 5, dueMonth: 3, billsFrom: '2026-01-01', shown: 1, dueDate: null },
          { provider: archived, description: 'Old', kind: 'recurring', expected: null, frequency: 'monthly', dueDay: 9, dueMonth: null, billsFrom: null, shown: 0, dueDate: null },
        ]);
      });

      it('skips an unscheduled provider without payments and hides one that has payments', async () => {
        await seedProvider('Nothing', {});
        const hidden = await seedProvider('Fee', { charge_frequency: 'yearly' });
        const monthly = await seedProvider('Tax', {});
        await seedPayment(hidden, '2026-02-07');
        await seedPayment(hidden, '2026-05-20');
        await seedPayment(monthly, '2026-03-15');

        await ds.runMigrations();

        expect(await recurringBills()).toEqual([
          { provider: hidden, description: 'Fee', kind: 'recurring', expected: null, frequency: 'yearly', dueDay: 20, dueMonth: 5, billsFrom: '2026-02-07', shown: 0, dueDate: null },
          { provider: monthly, description: 'Tax', kind: 'recurring', expected: null, frequency: 'monthly', dueDay: 15, dueMonth: null, billsFrom: '2026-03-15', shown: 0, dueDate: null },
        ]);
      });

      it('repoints provider payments (off-schedule too), keeps bill_id NULL, and leaves debt payments alone', async () => {
        const provider = await seedProvider('Rent', { due_day: 5 });
        const debt = await seedProvider('Loan', { due_day: 10 }, false, 'debt');
        await seedPayment(provider, '2026-01-05');
        await seedPayment(provider, '2026-01-17');
        await seedPayment(debt, '2026-01-10');

        await ds.runMigrations();

        const [{ id: billId }]: Array<{ id: number }> = await ds.query(`SELECT id FROM ${BILLS} WHERE provider_account_id = ?`, [provider]);
        expect(await ds.query(`SELECT source_account_id AS source, bill_id AS bill, provider_bill_id AS pb FROM ${BILL_PAYMENTS} ORDER BY id`)).toEqual([
          { source: provider, bill: null, pb: billId },
          { source: provider, bill: null, pb: billId },
          { source: debt, bill: null, pb: null },
        ]);
      });

      it('migrates one-offs unchanged, duplicates and ids included', async () => {
        const provider = await seedProvider('Rent', { due_day: 5 });
        for (const id of [3, 4]) {
          await ds.query(`INSERT INTO ${OLD_BILLS} (id, provider_account_id, due_date, amount, description) VALUES (?, ?, '2026-03-10', 5000, 'Tax')`, [id, provider]);
        }

        await ds.runMigrations();

        expect(await ds.query(`SELECT id, kind, expected_amount AS amount, description FROM ${BILLS} WHERE kind = 'one_off' ORDER BY id`)).toEqual([
          { id: 3, kind: 'one_off', amount: '5000', description: 'Tax' },
          { id: 4, kind: 'one_off', amount: '5000', description: 'Tax' },
        ]);
      });
    });

    describe('pre-flight', () => {
      it('rejects duplicate provider payments with ids and dates only, leaving the schema untouched', async () => {
        const provider = await seedProvider('Secret name', { due_day: 5 });
        await ds.query(`ALTER TABLE ${BILL_PAYMENTS} DROP INDEX uq_bank_bill_payments_derived`);
        await seedPayment(provider, '2026-01-05');
        await seedPayment(provider, '2026-01-05');

        const error = await ds.runMigrations().catch((e: Error) => e);

        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain(`${provider}:2026-01-05`);
        expect((error as Error).message).not.toContain('Secret name');
        expect(await tableNames(ds)).toContain(OLD_BILLS);
        expect(await tableNames(ds)).not.toContain(BILLS);
        expect(await columnInfo(ds, OLD_BILLS, 'kind')).toBeUndefined();
      });
    });

    describe('down', () => {
      it('restores the original columns, keys and one-offs, dropping the recurring rows', async () => {
        const provider = await seedProvider('Rent', { due_day: 5 });
        await ds.query(`INSERT INTO ${OLD_BILLS} (id, provider_account_id, due_date, amount, description) VALUES (3, ?, '2026-03-10', 5000, 'Tax')`, [provider]);
        await seedPayment(provider, '2026-01-05');
        await ds.runMigrations();

        await ds.undoLastMigration(); // categories
        await ds.undoLastMigration(); // counterparty
        await ds.undoLastMigration(); // bill payment transfers link (data only)
        await ds.undoLastMigration(); // transfers
        await ds.undoLastMigration(); // reconciliations
        await ds.undoLastMigration(); // provider-bills contract
        await ds.undoLastMigration(); // provider-bills expand

        expect(await tableNames(ds)).toContain(OLD_BILLS);
        expect(await tableNames(ds)).not.toContain(BILLS);
        expect(await columnInfo(ds, OLD_BILLS, 'amount')).toMatchObject({ type: 'bigint', nullable: false });
        expect(await columnInfo(ds, OLD_BILLS, 'due_date')).toMatchObject({ nullable: false });
        expect(await columnInfo(ds, OLD_BILLS, 'kind')).toBeUndefined();
        expect(await columnInfo(ds, BILL_PAYMENTS, 'provider_bill_id')).toBeUndefined();
        expect(await columnInfo(ds, BILL_PAYMENTS, 'provider_bill_due_date')).toBeUndefined();
        expect(await indexColumns(ds, BILL_PAYMENTS, 'uq_bank_bill_payments_derived')).toEqual(['source_account_id', 'derived_due_date']);
        expect(await ds.query(`SELECT id, amount FROM ${OLD_BILLS}`)).toEqual([{ id: 3, amount: '5000' }]);
        await expect(seedPayment(provider, '2026-01-05')).rejects.toThrow(/Duplicate entry/);
      });

      it('restores a partially applied up', async () => {
        const provider = await seedProvider('Rent', { due_day: 5 });
        await ds.query(`INSERT INTO ${OLD_BILLS} (id, provider_account_id, due_date, amount, description) VALUES (3, ?, '2026-03-10', 5000, 'Tax')`, [provider]);
        await ds.query(`RENAME TABLE ${OLD_BILLS} TO ${BILLS}`);
        await ds.query(ALTER_BILLS_SQL);

        const runner = ds.createQueryRunner();
        try {
          await new BankExpandProviderBills20261117120025().down(runner);
        } finally {
          await runner.release();
        }

        expect(await tableNames(ds)).toContain(OLD_BILLS);
        expect(await tableNames(ds)).not.toContain(BILLS);
        expect(await columnInfo(ds, OLD_BILLS, 'amount')).toMatchObject({ nullable: false });
        expect(await columnInfo(ds, OLD_BILLS, 'kind')).toBeUndefined();
        expect(await columnInfo(ds, BILL_PAYMENTS, 'derived_due_date')).toBeDefined();
      });
    });
  });

  describe('contract provider bills', () => {
    async function seedProvider(name: string): Promise<number> {
      const accountId = await insertAccount(ds, { userId: 1 }, name);
      await ds.query(`INSERT INTO ${PROVIDER_EXPENSE_DETAILS} (account_id) VALUES (?)`, [accountId]);
      return accountId;
    }

    function seedRecurring(provider: number, description: string, fields: Record<string, unknown> = {}): Promise<unknown> {
      const row = { provider_account_id: provider, kind: 'recurring', description, due_day: 5, ...fields };
      const columns = Object.keys(row);
      return ds.query(
        `INSERT INTO ${BILLS} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
        Object.values(row),
      );
    }

    const schedules = (): Promise<Array<Record<string, unknown>>> =>
      ds.query(
        `SELECT account_id AS id, expected_amount AS expected, charge_frequency AS frequency, due_day AS dueDay,
                due_month AS dueMonth, DATE_FORMAT(bills_from, '%Y-%m-%d') AS billsFrom, show_in_calendar AS shown,
                paying_account_id AS paying
           FROM ${PROVIDER_EXPENSE_DETAILS} ORDER BY account_id`,
      );

    async function runDown(): Promise<void> {
      const runner = ds.createQueryRunner();
      try {
        await new BankContractProviderBills20261120120026().down(runner);
      } finally {
        await runner.release();
      }
    }

    it('down backfills only from a single recurring bill (one-offs ignored), NULL for zero or several, and re-runs safely', async () => {
      const paying = await insertAccount(ds, { userId: 1 }, 'Checking');
      const single = await seedProvider('Single');
      const none = await seedProvider('None');
      const several = await seedProvider('Several');
      await seedRecurring(single, 'Rent', {
        expected_amount: 20000,
        charge_frequency: 'yearly',
        due_day: 7,
        due_month: 3,
        bills_from: '2026-02-01',
        show_in_calendar: 0,
        paying_account_id: paying,
      });
      await insertBill(ds, single);
      await insertBill(ds, none);
      await seedRecurring(several, 'Rent', { expected_amount: 100 });
      await seedRecurring(several, 'Fee', { expected_amount: 200 });

      await ds.undoLastMigration(); // categories
      await ds.undoLastMigration(); // counterparty
      await ds.undoLastMigration(); // bill payment transfers link (data only)
      await ds.undoLastMigration(); // transfers
      await ds.undoLastMigration(); // reconciliations
      await runDown();

      const empty = { expected: null, frequency: 'monthly', dueDay: null, dueMonth: null, billsFrom: null, shown: 1, paying: null };
      expect(await schedules()).toEqual([
        { id: single, expected: '20000', frequency: 'yearly', dueDay: 7, dueMonth: 3, billsFrom: '2026-02-01', shown: 0, paying },
        { id: none, ...empty },
        { id: several, ...empty },
      ]);
    });

    it('down falls back to the column defaults for a recurring bill with NULL frequency and visibility', async () => {
      const provider = await seedProvider('Nullish');
      await seedRecurring(provider, 'Rent', { charge_frequency: null, show_in_calendar: null });

      await ds.undoLastMigration(); // categories
      await ds.undoLastMigration(); // counterparty
      await ds.undoLastMigration(); // bill payment transfers link (data only)
      await ds.undoLastMigration(); // transfers
      await ds.undoLastMigration(); // reconciliations
      await ds.undoLastMigration(); // provider-bills contract

      expect(await schedules()).toEqual([
        { id: provider, expected: null, frequency: 'monthly', dueDay: 5, dueMonth: null, billsFrom: null, shown: 1, paying: null },
      ]);
    });

    it('up leaves the payment count unchanged', async () => {
      await resetDatabase(ds);
      await runMigrationsUpTo(ds, 'BankExpandProviderBills20261117120025');
      const provider = await seedProvider('Rent');
      await seedRecurring(provider, 'Rent');
      const [{ id: billId }]: Array<{ id: number }> = await ds.query(`SELECT id FROM ${BILLS}`);
      await insertPayment(ds, { source_account_id: provider, provider_bill_id: billId });
      await insertPayment(ds, { source_account_id: provider, provider_bill_id: billId, due_date: '2026-04-10' });
      const count = async (): Promise<unknown> => (await ds.query(`SELECT COUNT(*) AS n FROM ${BILL_PAYMENTS}`))[0].n;
      const before = await count();

      await ds.runMigrations();

      expect(await count()).toEqual(before);
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'expected_amount')).toBeUndefined();
    });
  });
});
