import type { DataSource } from 'typeorm';
import { ACCOUNTS, insertAccount } from './bank-seed.js';

/** Inserts one details row for the given account (e.g. `insertDebtDetails`). */
export type InsertDetails = (ds: DataSource, accountId: number) => Promise<unknown>;

/** What differs between the account-details tables sharing {@link itBehavesLikeAnAccountDetailsTable}. */
export interface AccountDetailsTable {
  /** Getter for the current test data source (see `useMigratedDataSource`). */
  dataSource: () => DataSource;
  /** The details table name. */
  table: string;
  /** Inserts one details row for an account. */
  insertDetails: InsertDetails;
  /** The name of the account the details are attached to. */
  accountName: string;
}

/**
 * Registers the checks shared by every one-to-one account-details table: `account_id` is the
 * primary key, references an existing account, and cascades on the account's deletion.
 *
 * @param details - the table under test, its insert helper, the account name and the data source getter.
 */
export function itBehavesLikeAnAccountDetailsTable(details: AccountDetailsTable): void {
  const { dataSource, table, insertDetails, accountName } = details;

  it('uses account_id as the primary key', async () => {
    const ds = dataSource();
    const accountId = await insertAccount(ds, { userId: 1 }, accountName);
    await insertDetails(ds, accountId);

    await expect(insertDetails(ds, accountId)).rejects.toThrow(/Duplicate entry/);
  });

  it('rejects details of an unknown account', async () => {
    await expect(insertDetails(dataSource(), 999999)).rejects.toThrow(/foreign key constraint fails/);
  });

  it('deletes the details with their account (FK ON DELETE CASCADE)', async () => {
    const ds = dataSource();
    const accountId = await insertAccount(ds, { userId: 1 }, accountName);
    await insertDetails(ds, accountId);

    await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [accountId]);

    expect(await ds.query(`SELECT account_id FROM ${table}`)).toEqual([]);
  });
}
