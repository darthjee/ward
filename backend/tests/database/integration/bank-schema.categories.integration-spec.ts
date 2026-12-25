import type { DataSource } from 'typeorm';
import { CATEGORIES, insertAccount, insertCategory, insertTransaction, TRANSACTIONS } from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';
import { columnInfo, indexColumns, indexNames } from '../../support/database/integration/schema-inspection.js';

describe('bank schema (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;

  beforeAll(() => {
    ds = dataSource();
  });

  describe('bank_categories', () => {
    it('creates the columns, the generated name key included', async () => {
      expect(await columnInfo(ds, CATEGORIES, 'name')).toMatchObject({ type: 'varchar(255)', nullable: false });
      expect(await columnInfo(ds, CATEGORIES, 'kind')).toMatchObject({ type: 'varchar(16)', nullable: false });
      expect(await columnInfo(ds, CATEGORIES, 'archived_at')).toMatchObject({ nullable: true });
      expect(await columnInfo(ds, CATEGORIES, 'active_name_key')).toMatchObject({ type: 'varchar(255)', nullable: true });
    });

    it('creates the two per-owner unique indexes', async () => {
      expect(await indexNames(ds, CATEGORIES)).toEqual([
        'idx_bank_categories_organization_id_active_name_key',
        'idx_bank_categories_user_id_active_name_key',
        'PRIMARY',
      ]);
    });

    it('requires exactly one owner', async () => {
      await expect(insertCategory(ds, { userId: 1, organizationId: 2 }, 'Both')).rejects.toThrow(/bank_categories_exactly_one_owner/);
      await expect(insertCategory(ds, {}, 'Neither')).rejects.toThrow(/bank_categories_exactly_one_owner/);
    });

    it('scopes the name clash to one owner and ignores archived names', async () => {
      await insertCategory(ds, { organizationId: 7 }, 'Food', true);
      await insertCategory(ds, { organizationId: 7 }, 'Food');

      await expect(insertCategory(ds, { organizationId: 7 }, 'food')).rejects.toThrow(/Duplicate entry/);
      await expect(insertCategory(ds, { userId: 7 }, 'Food')).resolves.toBeGreaterThan(0);
    });
  });

  describe('bank_transactions.category_id', () => {
    it('is a nullable, indexed column', async () => {
      expect(await columnInfo(ds, TRANSACTIONS, 'category_id')).toMatchObject({ type: 'int', nullable: true });
      expect(await indexColumns(ds, TRANSACTIONS, 'idx_bank_transactions_category_id')).toEqual(['category_id']);
    });

    it('restricts deleting a referenced category', async () => {
      const id = await insertCategory(ds, { userId: 1 }, 'Food');
      await insertTransaction(ds, await insertAccount(ds, { userId: 1 }, 'Checking'));
      await ds.query(`UPDATE ${TRANSACTIONS} SET category_id = ?`, [id]);

      await expect(ds.query(`DELETE FROM ${CATEGORIES} WHERE id = ?`, [id])).rejects.toThrow(/foreign key constraint/);
    });
  });
});
