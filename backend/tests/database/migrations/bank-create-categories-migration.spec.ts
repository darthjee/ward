import type { Table } from 'typeorm';
import {
  BankCreateCategories20261225120031,
  CATEGORIES_CONSTRAINTS_SQL,
  TRANSACTIONS_CATEGORY_SQL,
} from '../../../src/database/migrations/20261225120031-bank-create-categories.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

function sqls(runner: ReturnType<typeof fakeQueryRunner>): string[] {
  return runner.query.mock.calls.map((call) => call[0] as string).filter((sql) => !sql.includes('information_schema'));
}

describe('BankCreateCategories20261225120031', () => {
  const migration = new BankCreateCategories20261225120031();

  describe('up', () => {
    it('creates the table, then its constraints, then the transactions link', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(runner.calls).toEqual(['createTable', 'query', 'query']);
      expect(sqls(runner)).toEqual([CATEGORIES_CONSTRAINTS_SQL, TRANSACTIONS_CATEGORY_SQL]);
      const table = runner.createTable.mock.calls[0][0] as Table;
      expect(table.name).toBe('bank_categories');
      expect(table.columns.map((c) => [c.name, c.type, c.isNullable])).toEqual([
        ['id', 'int', false],
        ['user_id', 'int', true],
        ['organization_id', 'int', true],
        ['name', 'varchar', false],
        ['kind', 'varchar', false],
        ['archived_at', 'datetime', true],
        ['created_at', 'datetime', false],
        ['updated_at', 'datetime', false],
      ]);
    });

    it('declares the accent-sensitive name key, the unique indexes, the owner check and the RESTRICT FK', () => {
      expect(CATEGORIES_CONSTRAINTS_SQL).toContain('COLLATE utf8mb4_0900_as_cs');
      expect(CATEGORIES_CONSTRAINTS_SQL).toContain('(`user_id`, `active_name_key`)');
      expect(CATEGORIES_CONSTRAINTS_SQL).toContain('(`organization_id`, `active_name_key`)');
      expect(CATEGORIES_CONSTRAINTS_SQL).toContain('CONSTRAINT `bank_categories_exactly_one_owner`');
      expect(TRANSACTIONS_CATEGORY_SQL).toContain('ADD COLUMN `category_id` INT NULL');
      expect(TRANSACTIONS_CATEGORY_SQL).toContain('REFERENCES `bank_categories` (`id`) ON DELETE RESTRICT');
    });
  });

  describe('down', () => {
    it('drops the FK, the index, the column and then the table', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async () => [{ 1: 1 }]);

      await migration.down(asQueryRunner(runner));

      expect(sqls(runner)).toEqual([
        'ALTER TABLE `bank_transactions` DROP FOREIGN KEY `fk_bank_transactions_category_id`',
        'ALTER TABLE `bank_transactions` DROP INDEX `idx_bank_transactions_category_id`',
        'ALTER TABLE `bank_transactions` DROP COLUMN `category_id`',
        'DROP TABLE IF EXISTS `bank_categories`',
      ]);
    });

    it('skips the guarded drops when nothing exists', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async () => []);
      runner.hasColumn.mockResolvedValue(false);

      await migration.down(asQueryRunner(runner));

      expect(sqls(runner)).toEqual(['DROP TABLE IF EXISTS `bank_categories`']);
    });
  });
});
