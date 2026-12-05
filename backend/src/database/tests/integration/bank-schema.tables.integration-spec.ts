import type { DataSource } from 'typeorm';
import { columnInfo, indexColumns, indexNames, tableNames } from './schema-inspection.js';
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
} from './support/bank-seed.js';
import { createTestDataSource, resetDatabase } from './test-data-source.js';

const TRANSACTIONS = 'bank_transactions';
const INVESTMENT_DETAILS = 'bank_investment_details';
const RECONCILIATIONS = 'bank_reconciliations';
const TRANSFERS = 'bank_transfers';

const PROVIDER_SCHEDULE_COLUMNS = [
  'expected_amount',
  'charge_frequency',
  'due_day',
  'due_month',
  'bills_from',
  'show_in_calendar',
  'paying_account_id',
];

function insertTransaction(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(
    `INSERT INTO ${TRANSACTIONS} (account_id, date, amount, description) VALUES (?, '2026-01-02', -1250, 'Coffee')`,
    [accountId],
  );
}

function insertDebtDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${DEBT_DETAILS} (account_id, interest_rate, instalment_amount) VALUES (?, 1.99, 50000)`, [
    accountId,
  ]);
}

function insertInvestmentDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${INVESTMENT_DETAILS} (account_id, kind, yield_rate, yield_period) VALUES (?, 'fund', 12.5, 'yearly')`, [
    accountId,
  ]);
}

function insertProviderExpenseDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${PROVIDER_EXPENSE_DETAILS} (account_id, provider_tax_id) VALUES (?, '12.345.678/0001-90')`, [
    accountId,
  ]);
}

async function insertReconciliation(ds: DataSource, accountId: number, reconciled = false): Promise<number> {
  const result: { insertId: number } = await ds.query(
    `INSERT INTO ${RECONCILIATIONS} (account_id, statement_date, statement_balance, reconciled_at)
     VALUES (?, '2026-10-31', 1000, ?)`,
    [accountId, reconciled ? new Date() : null],
  );
  return result.insertId;
}

async function insertTransfer(ds: DataSource): Promise<number> {
  const result: { insertId: number } = await ds.query(`INSERT INTO ${TRANSFERS} () VALUES ()`);
  return result.insertId;
}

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

  describe('bank_accounts', () => {
    it('creates the BIGINT opening balance and the generated name key', async () => {
      expect(await columnInfo(ds, ACCOUNTS, 'opening_balance')).toMatchObject({ type: 'bigint', nullable: false, default: '0' });
      expect(await columnInfo(ds, ACCOUNTS, 'active_name_key')).toMatchObject({ type: 'varchar(255)', nullable: true });
    });

    it('creates the two per-owner unique indexes', async () => {
      expect(await indexNames(ds, ACCOUNTS)).toEqual([
        'idx_bank_accounts_organization_id_active_name_key',
        'idx_bank_accounts_user_id_active_name_key',
        'PRIMARY',
      ]);
    });

    it('rejects a row with both owners', async () => {
      await expect(insertAccount(ds, { userId: 1, organizationId: 2 }, 'Both')).rejects.toThrow(
        /bank_accounts_exactly_one_owner/,
      );
    });

    it('rejects a row with neither owner', async () => {
      await expect(insertAccount(ds, {}, 'Neither')).rejects.toThrow(/bank_accounts_exactly_one_owner/);
    });

    it('rejects a case-insensitive active-name clash within one user', async () => {
      await insertAccount(ds, { userId: 1 }, 'Nubank');

      await expect(insertAccount(ds, { userId: 1 }, 'NUBANK')).rejects.toThrow(/Duplicate entry/);
    });

    it('rejects a case-insensitive active-name clash within one organization', async () => {
      await insertAccount(ds, { organizationId: 7 }, 'Nubank');

      await expect(insertAccount(ds, { organizationId: 7 }, 'nubank')).rejects.toThrow(/Duplicate entry/);
    });

    it('allows the same name for a user and an organization, and in two organizations', async () => {
      await insertAccount(ds, { userId: 1 }, 'Nubank');

      await expect(insertAccount(ds, { organizationId: 1 }, 'Nubank')).resolves.toBeGreaterThan(0);
      await expect(insertAccount(ds, { organizationId: 2 }, 'Nubank')).resolves.toBeGreaterThan(0);
      await expect(insertAccount(ds, { userId: 2 }, 'Nubank')).resolves.toBeGreaterThan(0);
    });

    it('never clashes with an archived name', async () => {
      await insertAccount(ds, { userId: 1 }, 'Nubank', true);
      await insertAccount(ds, { userId: 1 }, 'Nubank', true);

      await expect(insertAccount(ds, { userId: 1 }, 'nubank')).resolves.toBeGreaterThan(0);
    });

    it('rejects archiving being undone onto an active name', async () => {
      const archived = await insertAccount(ds, { userId: 1 }, 'Nubank', true);
      await insertAccount(ds, { userId: 1 }, 'NuBank');

      await expect(ds.query(`UPDATE ${ACCOUNTS} SET archived_at = NULL WHERE id = ?`, [archived])).rejects.toThrow(
        /Duplicate entry/,
      );
    });

    it('does not treat accented and unaccented names as a clash', async () => {
      await insertAccount(ds, { userId: 1 }, 'Itaú');

      await expect(insertAccount(ds, { userId: 1 }, 'Itau')).resolves.toBeGreaterThan(0);
      await expect(insertAccount(ds, { userId: 1 }, 'ITAÚ')).rejects.toThrow(/Duplicate entry/);
    });
  });

  describe('bank_transactions', () => {
    it('creates the (account_id, date, id) index', async () => {
      const rows: Array<{ column: string }> = await ds.query(
        `SELECT COLUMN_NAME AS \`column\` FROM information_schema.STATISTICS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? ORDER BY SEQ_IN_INDEX`,
        [TRANSACTIONS, 'idx_bank_transactions_account_id_date_id'],
      );

      expect(rows.map(({ column }) => column)).toEqual(['account_id', 'date', 'id']);
    });

    it('refuses to delete an account that has transactions (FK ON DELETE RESTRICT)', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertTransaction(ds, accountId);

      await expect(ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId])).rejects.toThrow(
        /foreign key constraint fails/,
      );
    });

    it('deletes an account without transactions', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId]);

      expect(await ds.query(`SELECT id FROM ${ACCOUNTS}`)).toEqual([]);
    });

    it('creates sent_to_accountant_at as a nullable datetime with no default', async () => {
      expect(await columnInfo(ds, TRANSACTIONS, 'sent_to_accountant_at')).toMatchObject({
        type: 'datetime',
        nullable: true,
        default: null,
      });
    });

    it('leaves sent_to_accountant_at NULL on a new transaction', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertTransaction(ds, accountId);

      expect(await ds.query(`SELECT sent_to_accountant_at AS sent FROM ${TRANSACTIONS}`)).toEqual([{ sent: null }]);
    });

    it('rejects a transaction of an unknown account', async () => {
      await expect(insertTransaction(ds, 999999)).rejects.toThrow(/foreign key constraint fails/);
    });
  });

  describe('bank_debt_details', () => {
    it('creates the columns with their types, nullability and defaults', async () => {
      expect(await columnInfo(ds, DEBT_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, DEBT_DETAILS, 'interest_rate')).toMatchObject({ type: 'decimal(7,4)', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'interest_period')).toMatchObject({ type: 'varchar(16)', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'instalment_amount')).toMatchObject({ type: 'bigint', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'instalment_frequency')).toMatchObject({
        type: 'varchar(16)',
        nullable: false,
        default: 'monthly',
      });
      expect(await columnInfo(ds, DEBT_DETAILS, 'due_day')).toMatchObject({ type: 'tinyint', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'due_month')).toMatchObject({ type: 'tinyint', nullable: true });
      expect(await columnInfo(ds, DEBT_DETAILS, 'instalment_count')).toMatchObject({ type: 'int', nullable: true });
    });

    it('uses account_id as the primary key', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Car loan');
      await insertDebtDetails(ds, accountId);

      await expect(insertDebtDetails(ds, accountId)).rejects.toThrow(/Duplicate entry/);
    });

    it('rejects details of an unknown account', async () => {
      await expect(insertDebtDetails(ds, 999999)).rejects.toThrow(/foreign key constraint fails/);
    });

    it('deletes the details with their account (FK ON DELETE CASCADE)', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Car loan');
      await insertDebtDetails(ds, accountId);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId]);

      expect(await ds.query(`SELECT account_id FROM ${DEBT_DETAILS}`)).toEqual([]);
    });
  });

  describe('bank_investment_details', () => {
    it('creates the columns with their types and nullability', async () => {
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'kind')).toMatchObject({ type: 'varchar(16)', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'yield_rate')).toMatchObject({ type: 'decimal(7,4)', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'yield_period')).toMatchObject({ type: 'varchar(16)', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'maturity_date')).toMatchObject({ type: 'date', nullable: true });
      expect(await columnInfo(ds, INVESTMENT_DETAILS, 'liquidity_days')).toMatchObject({ type: 'int', nullable: true });
    });

    it('uses account_id as the primary key', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'CDB');
      await insertInvestmentDetails(ds, accountId);

      await expect(insertInvestmentDetails(ds, accountId)).rejects.toThrow(/Duplicate entry/);
    });

    it('rejects details of an unknown account', async () => {
      await expect(insertInvestmentDetails(ds, 999999)).rejects.toThrow(/foreign key constraint fails/);
    });

    it('deletes the details with their account (FK ON DELETE CASCADE)', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'CDB');
      await insertInvestmentDetails(ds, accountId);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId]);

      expect(await ds.query(`SELECT account_id FROM ${INVESTMENT_DETAILS}`)).toEqual([]);
    });
  });

  describe('bank_provider_expense_details', () => {
    it('creates the columns with their types, nullability and defaults', async () => {
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'for_accountant')).toMatchObject({
        type: expect.stringMatching(/^tinyint/),
        nullable: false,
        default: '1',
      });
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, 'provider_tax_id')).toMatchObject({ type: 'varchar(32)', nullable: true });
    });

    it.each(PROVIDER_SCHEDULE_COLUMNS)('no longer has the provider-level schedule column %s', async (column) => {
      expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, column)).toBeUndefined();
    });

    it('uses account_id as the primary key', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Accountant');
      await insertProviderExpenseDetails(ds, accountId);

      await expect(insertProviderExpenseDetails(ds, accountId)).rejects.toThrow(/Duplicate entry/);
    });

    it('rejects details of an unknown account', async () => {
      await expect(insertProviderExpenseDetails(ds, 999999)).rejects.toThrow(/foreign key constraint fails/);
    });

    it('deletes the details with their account (FK ON DELETE CASCADE)', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Accountant');
      await insertProviderExpenseDetails(ds, accountId);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId]);

      expect(await ds.query(`SELECT account_id FROM ${PROVIDER_EXPENSE_DETAILS}`)).toEqual([]);
    });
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

  describe('bank_reconciliations', () => {
    it('creates the columns', async () => {
      expect(await columnInfo(ds, RECONCILIATIONS, 'account_id')).toMatchObject({ type: 'int', nullable: false });
      expect(await columnInfo(ds, RECONCILIATIONS, 'statement_date')).toMatchObject({ type: 'date', nullable: false });
      expect(await columnInfo(ds, RECONCILIATIONS, 'statement_balance')).toMatchObject({ type: 'bigint', nullable: false });
      expect(await columnInfo(ds, RECONCILIATIONS, 'reconciled_at')).toMatchObject({ type: 'datetime', nullable: true });
      expect(await columnInfo(ds, RECONCILIATIONS, 'open_key')).toMatchObject({ type: 'int', nullable: true });
      expect(await columnInfo(ds, TRANSACTIONS, 'reconciliation_id')).toMatchObject({ type: 'int', nullable: true });
    });

    it('creates the indexes', async () => {
      expect(await indexNames(ds, RECONCILIATIONS)).toEqual([
        'idx_bank_reconciliations_account_id_statement_date',
        'idx_bank_reconciliations_open_key',
        'PRIMARY',
      ]);
      expect(await indexColumns(ds, RECONCILIATIONS, 'idx_bank_reconciliations_account_id_statement_date')).toEqual([
        'account_id',
        'statement_date',
      ]);
      expect(await indexColumns(ds, TRANSACTIONS, 'idx_bank_transactions_reconciliation_id')).toEqual(['reconciliation_id']);
    });

    it('rejects a second open statement on the same account', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertReconciliation(ds, accountId);

      await expect(insertReconciliation(ds, accountId)).rejects.toThrow(/Duplicate entry/);
    });

    it('allows a new open statement once the first is reconciled, and one on another account', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      const otherId = await insertAccount(ds, { userId: 1 }, 'Itau');
      const first = await insertReconciliation(ds, accountId);

      await expect(insertReconciliation(ds, otherId)).resolves.toBeGreaterThan(0);
      await ds.query(`UPDATE ${RECONCILIATIONS} SET reconciled_at = NOW() WHERE id = ?`, [first]);

      await expect(insertReconciliation(ds, accountId)).resolves.toBeGreaterThan(first);
      await expect(insertReconciliation(ds, accountId, true)).resolves.toBeGreaterThan(first);
    });

    it('rejects undoing a statement while another one is open', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      const finished = await insertReconciliation(ds, accountId, true);
      await insertReconciliation(ds, accountId);

      await expect(ds.query(`UPDATE ${RECONCILIATIONS} SET reconciled_at = NULL WHERE id = ?`, [finished])).rejects.toThrow(
        /Duplicate entry/,
      );
    });

    it('sets reconciliation_id to NULL on the transactions when the statement is deleted (cancel)', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      const statementId = await insertReconciliation(ds, accountId);
      await insertTransaction(ds, accountId);
      await ds.query(`UPDATE ${TRANSACTIONS} SET reconciliation_id = ?`, [statementId]);

      await ds.query(`DELETE FROM ${RECONCILIATIONS} WHERE id = ?`, [statementId]);

      expect(await ds.query(`SELECT reconciliation_id AS id FROM ${TRANSACTIONS}`)).toEqual([{ id: null }]);
    });

    it('cascades the account deletion to its zero-row statements', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertReconciliation(ds, accountId);

      await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId]);

      expect(await ds.query(`SELECT id FROM ${RECONCILIATIONS}`)).toEqual([]);
    });

    it('rejects a transaction linked to an unknown statement', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertTransaction(ds, accountId);

      await expect(ds.query(`UPDATE ${TRANSACTIONS} SET reconciliation_id = 999999`)).rejects.toThrow(
        /foreign key constraint fails/,
      );
    });
  });

  describe('bank_transfers', () => {
    async function seedTransferred(): Promise<number> {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      const transferId = await insertTransfer(ds);
      await insertTransaction(ds, accountId);
      await ds.query(`UPDATE ${TRANSACTIONS} SET transfer_id = ?`, [transferId]);
      return transferId;
    }

    it('has only an id and the timestamps', async () => {
      const columns: Array<{ name: string }> = await ds.query(
        `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION`,
        [TRANSFERS],
      );

      expect(columns.map(({ name }) => name)).toEqual(['id', 'created_at', 'updated_at']);
    });

    it('links transactions through a nullable, indexed transfer_id', async () => {
      expect(await columnInfo(ds, TRANSACTIONS, 'transfer_id')).toMatchObject({ type: 'int', nullable: true });
      expect(await indexColumns(ds, TRANSACTIONS, 'idx_bank_transactions_transfer_id')).toEqual(['transfer_id']);
    });

    it('declares the link ON DELETE RESTRICT', async () => {
      const rules: Array<{ rule: string }> = await ds.query(
        `SELECT DELETE_RULE AS rule FROM information_schema.REFERENTIAL_CONSTRAINTS
          WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'fk_bank_transactions_transfer_id'`,
      );

      expect(rules).toEqual([{ rule: 'RESTRICT' }]);
    });

    it('rejects deleting a transfer still referenced by a transaction', async () => {
      const transferId = await seedTransferred();

      await expect(ds.query(`DELETE FROM ${TRANSFERS} WHERE id = ?`, [transferId])).rejects.toThrow(
        /foreign key constraint fails/,
      );
    });

    it('deletes the transfer once its transactions are gone', async () => {
      const transferId = await seedTransferred();

      await ds.query(`DELETE FROM ${TRANSACTIONS}`);
      await ds.query(`DELETE FROM ${TRANSFERS} WHERE id = ?`, [transferId]);

      expect(await ds.query(`SELECT id FROM ${TRANSFERS}`)).toEqual([]);
    });

    it('rejects a transaction linked to an unknown transfer', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertTransaction(ds, accountId);

      await expect(ds.query(`UPDATE ${TRANSACTIONS} SET transfer_id = 999999`)).rejects.toThrow(
        /foreign key constraint fails/,
      );
    });
  });

  describe('down', () => {
    it('drops bank_transfers, then bank_reconciliations, restores the provider schedule, drops the bill tables, then the schedule fields, then sent_to_accountant_at, then bank_provider_expense_details, bank_investment_details, bank_debt_details, then bank_transactions, then bank_accounts', async () => {
      // First undo the bill payment transfers link (data only), then the transfers (drops the table and the transactions link).
      await ds.undoLastMigration();
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(TRANSFERS);
      expect(await columnInfo(ds, TRANSACTIONS, 'transfer_id')).toBeUndefined();
      expect(await tableNames(ds)).toContain(RECONCILIATIONS);
      // Then undo the reconciliations (drops the table and the transactions link).
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(RECONCILIATIONS);
      expect(await columnInfo(ds, TRANSACTIONS, 'reconciliation_id')).toBeUndefined();
      // Then undo the provider-bills contract (re-adds the provider schedule columns), then the
      // provider-bills expand (back to bank_bills), then the later, non-bank auth locale migration.
      await ds.undoLastMigration();
      for (const column of PROVIDER_SCHEDULE_COLUMNS) {
        expect(await columnInfo(ds, PROVIDER_EXPENSE_DETAILS, column)).toBeDefined();
      }
      await ds.undoLastMigration();
      await ds.undoLastMigration();
      expect(await tableNames(ds)).toContain(OLD_BILLS);
      expect(await tableNames(ds)).not.toContain(BILLS);
      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(BILL_PAYMENTS);
      expect(await tableNames(ds)).not.toContain(OLD_BILLS);
      expect(await columnInfo(ds, DEBT_DETAILS, 'bills_from')).toBeDefined();

      await ds.undoLastMigration();
      for (const table of [DEBT_DETAILS, PROVIDER_EXPENSE_DETAILS]) {
        expect(await columnInfo(ds, table, 'bills_from')).toBeUndefined();
        expect(await columnInfo(ds, table, 'show_in_calendar')).toBeUndefined();
        expect(await columnInfo(ds, table, 'paying_account_id')).toBeUndefined();
      }
      expect(await columnInfo(ds, TRANSACTIONS, 'sent_to_accountant_at')).toBeDefined();

      await ds.undoLastMigration();
      expect(await columnInfo(ds, TRANSACTIONS, 'sent_to_accountant_at')).toBeUndefined();
      expect(await tableNames(ds)).toContain(PROVIDER_EXPENSE_DETAILS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(PROVIDER_EXPENSE_DETAILS);
      expect(await tableNames(ds)).toContain(INVESTMENT_DETAILS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(INVESTMENT_DETAILS);
      expect(await tableNames(ds)).toContain(DEBT_DETAILS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(DEBT_DETAILS);
      expect(await tableNames(ds)).toContain(TRANSACTIONS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(TRANSACTIONS);
      expect(await tableNames(ds)).toContain(ACCOUNTS);

      await ds.undoLastMigration();
      expect(await tableNames(ds)).not.toContain(ACCOUNTS);
    });
  });
});
