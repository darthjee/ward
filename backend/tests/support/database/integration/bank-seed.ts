import type { DataSource } from 'typeorm';

export const ACCOUNTS = 'bank_accounts';
export const DEBT_DETAILS = 'bank_debt_details';
export const PROVIDER_EXPENSE_DETAILS = 'bank_provider_expense_details';
export const BILLS = 'bank_provider_bills';
export const OLD_BILLS = 'bank_bills';
export const BILL_PAYMENTS = 'bank_bill_payments';
export const TRANSACTIONS = 'bank_transactions';
export const INVESTMENT_DETAILS = 'bank_investment_details';
export const RECONCILIATIONS = 'bank_reconciliations';
export const TRANSFERS = 'bank_transfers';
export const CATEGORIES = 'bank_categories';
export const CREDIT_CARD_DETAILS = 'bank_credit_card_details';
export const REMINDER_PREFERENCES = 'bank_reminder_preferences';
export const REMINDER_DELIVERIES = 'bank_reminder_deliveries';
export const REMINDER_NOTIFICATIONS = 'bank_reminder_notifications';
export const TRANSFER_SCHEDULES = 'bank_transfer_schedules';
export const TRANSFER_OCCURRENCES = 'bank_transfer_occurrences';

/** The provider-level schedule columns moved off `bank_provider_expense_details` onto the provider bills. */
export const PROVIDER_SCHEDULE_COLUMNS = [
  'expected_amount',
  'charge_frequency',
  'due_day',
  'due_month',
  'bills_from',
  'show_in_calendar',
  'paying_account_id',
];

/** The owner of an account: exactly one of the two ids is expected to be set. */
export interface Owner {
  userId?: number | null;
  organizationId?: number | null;
}

/**
 * Inserts a regular bank account.
 *
 * @param ds - an initialized test data source.
 * @param owner - the user or organization that owns the account.
 * @param name - the account name.
 * @param archived - whether the account is archived (defaults to false).
 * @returns the inserted account's id.
 */
export async function insertAccount(ds: DataSource, owner: Owner, name: string, archived = false): Promise<number> {
  const result: { insertId: number } = await ds.query(
    `INSERT INTO ${ACCOUNTS} (user_id, organization_id, type, name, currency, opening_date, archived_at)
     VALUES (?, ?, 'regular', ?, 'BRL', '2026-01-01', ?)`,
    [owner.userId ?? null, owner.organizationId ?? null, name, archived ? new Date() : null],
  );
  return result.insertId;
}

/**
 * Inserts a one-off provider bill.
 *
 * @param ds - an initialized test data source.
 * @param providerId - the provider account the bill belongs to.
 * @param payingId - the paying account, or null (defaults to null).
 * @returns the inserted bill's id.
 */
export async function insertBill(ds: DataSource, providerId: number, payingId: number | null = null): Promise<number> {
  const result: { insertId: number } = await ds.query(
    `INSERT INTO ${BILLS} (provider_account_id, paying_account_id, due_date, expected_amount, description) VALUES (?, ?, '2026-03-10', 5000, 'Tax')`,
    [providerId, payingId],
  );
  return result.insertId;
}

/**
 * Inserts a bill payment, with `bill_id` NULL, due date 2026-03-10 and status `skipped` unless overridden.
 *
 * @param ds - an initialized test data source.
 * @param fields - the column values, overriding the defaults.
 * @returns the inserted payment's id.
 */
export async function insertPayment(ds: DataSource, fields: Record<string, unknown>): Promise<number> {
  const row = { bill_id: null, due_date: '2026-03-10', status: 'skipped', ...fields };
  const columns = Object.keys(row);
  const result: { insertId: number } = await ds.query(
    `INSERT INTO ${BILL_PAYMENTS} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    Object.values(row),
  );
  return result.insertId;
}

/**
 * Inserts a transaction of -12.50 on 2026-01-02.
 *
 * @param ds - an initialized test data source.
 * @param accountId - the account the transaction belongs to.
 * @returns the raw insert result.
 */
export function insertTransaction(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(
    `INSERT INTO ${TRANSACTIONS} (account_id, date, amount, description) VALUES (?, '2026-01-02', -1250, 'Coffee')`,
    [accountId],
  );
}

/**
 * Inserts the debt details of an account.
 *
 * @param ds - an initialized test data source.
 * @param accountId - the account the details belong to.
 * @returns the raw insert result.
 */
export function insertDebtDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${DEBT_DETAILS} (account_id, interest_rate, instalment_amount) VALUES (?, 1.99, 50000)`, [
    accountId,
  ]);
}

/**
 * Inserts the investment details of an account.
 *
 * @param ds - an initialized test data source.
 * @param accountId - the account the details belong to.
 * @returns the raw insert result.
 */
export function insertInvestmentDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${INVESTMENT_DETAILS} (account_id, kind, yield_rate, yield_period) VALUES (?, 'fund', 12.5, 'yearly')`, [
    accountId,
  ]);
}

/**
 * Inserts the provider expense details of an account.
 *
 * @param ds - an initialized test data source.
 * @param accountId - the account the details belong to.
 * @returns the raw insert result.
 */
export function insertProviderExpenseDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${PROVIDER_EXPENSE_DETAILS} (account_id, provider_tax_id) VALUES (?, '12.345.678/0001-90')`, [
    accountId,
  ]);
}

/**
 * Inserts the credit card details of an account.
 *
 * @param ds - an initialized test data source.
 * @param accountId - the account the details belong to.
 * @returns the raw insert result.
 */
export function insertCreditCardDetails(ds: DataSource, accountId: number): Promise<unknown> {
  return ds.query(`INSERT INTO ${CREDIT_CARD_DETAILS} (account_id, closing_day, due_day) VALUES (?, 25, 5)`, [accountId]);
}

/**
 * Inserts a reconciliation statement dated 2026-10-31 with a balance of 10.00.
 *
 * @param ds - an initialized test data source.
 * @param accountId - the account the statement belongs to.
 * @param reconciled - whether the statement is already finished (defaults to false, i.e. open).
 * @returns the inserted statement's id.
 */
export async function insertReconciliation(ds: DataSource, accountId: number, reconciled = false): Promise<number> {
  const result: { insertId: number } = await ds.query(
    `INSERT INTO ${RECONCILIATIONS} (account_id, statement_date, statement_balance, reconciled_at)
     VALUES (?, '2026-10-31', 1000, ?)`,
    [accountId, reconciled ? new Date() : null],
  );
  return result.insertId;
}

/**
 * Inserts an empty transfer.
 *
 * @param ds - an initialized test data source.
 * @returns the inserted transfer's id.
 */
export async function insertTransfer(ds: DataSource): Promise<number> {
  const result: { insertId: number } = await ds.query(`INSERT INTO ${TRANSFERS} () VALUES ()`);
  return result.insertId;
}

/**
 * Inserts a category.
 *
 * @param ds - an initialized test data source.
 * @param owner - the user or organization that owns the category.
 * @param name - the category name.
 * @param archived - whether the category is archived (defaults to false).
 * @param kind - the category kind (defaults to expense).
 * @returns the inserted category's id.
 */
export async function insertCategory(
  ds: DataSource,
  owner: Owner,
  name: string,
  archived = false,
  kind: 'income' | 'expense' = 'expense',
): Promise<number> {
  const result: { insertId: number } = await ds.query(
    `INSERT INTO ${CATEGORIES} (user_id, organization_id, name, kind, archived_at) VALUES (?, ?, ?, ?, ?)`,
    [owner.userId ?? null, owner.organizationId ?? null, name, kind, archived ? new Date() : null],
  );
  return result.insertId;
}
