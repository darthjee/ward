import type { DataSource } from 'typeorm';
import {
  ACCOUNTS,
  insertAccount,
  insertTransaction,
  insertTransfer,
  TRANSACTIONS,
  TRANSFERS,
} from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import { columnInfo, indexColumns } from '../../support/database/integration/schema-inspection.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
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

    it('creates counterparty as a nullable varchar(255) with no default', async () => {
      expect(await columnInfo(ds, TRANSACTIONS, 'counterparty')).toMatchObject({
        type: 'varchar(255)',
        nullable: true,
        default: null,
      });
    });

    it('leaves counterparty NULL on a new transaction', async () => {
      const accountId = await insertAccount(ds, { userId: 1 }, 'Nubank');
      await insertTransaction(ds, accountId);

      expect(await ds.query(`SELECT counterparty FROM ${TRANSACTIONS}`)).toEqual([{ counterparty: null }]);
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
});
