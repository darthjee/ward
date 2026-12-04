import type { DataSource } from 'typeorm';

export const ACCOUNTS = 'bank_accounts';
export const DEBT_DETAILS = 'bank_debt_details';
export const PROVIDER_EXPENSE_DETAILS = 'bank_provider_expense_details';
export const BILLS = 'bank_provider_bills';
export const OLD_BILLS = 'bank_bills';
export const BILL_PAYMENTS = 'bank_bill_payments';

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
