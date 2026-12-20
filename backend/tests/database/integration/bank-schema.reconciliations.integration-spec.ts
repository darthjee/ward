import type { DataSource } from 'typeorm';
import { columnInfo, indexColumns, indexNames } from '../../support/database/integration/schema-inspection.js';
import {
  ACCOUNTS,
  insertAccount,
  insertReconciliation,
  insertTransaction,
  RECONCILIATIONS,
  TRANSACTIONS,
} from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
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
});
