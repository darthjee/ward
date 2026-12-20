import type { Table } from 'typeorm';
import {
  BankCreateTransfers20261201120028,
  TRANSACTIONS_TRANSFER_SQL,
} from '../../../src/database/migrations/20261201120028-bank-create-transfers.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

function sqls(runner: ReturnType<typeof fakeQueryRunner>): string[] {
  return runner.query.mock.calls.map((call) => call[0] as string);
}

describe('BankCreateTransfers20261201120028', () => {
  const migration = new BankCreateTransfers20261201120028();

  describe('up', () => {
    it('creates the table, then the transactions link', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(runner.calls).toEqual(['createTable', 'query']);
      expect(runner.createTable.mock.calls[0][1]).toBe(true);
      expect(sqls(runner)).toEqual([TRANSACTIONS_TRANSFER_SQL]);
    });

    it('declares only id and timestamps, with no owner columns, indices or FKs', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      const table = runner.createTable.mock.calls[0][0] as Table;
      expect(table.name).toBe('bank_transfers');
      expect(table.columns.map((c) => [c.name, c.type, c.isNullable])).toEqual([
        ['id', 'int', false],
        ['created_at', 'datetime', false],
        ['updated_at', 'datetime', false],
      ]);
      expect(table.indices).toEqual([]);
      expect(table.foreignKeys).toEqual([]);
    });

    it('adds the nullable transfer_id with its index and ON DELETE RESTRICT FK', () => {
      expect(TRANSACTIONS_TRANSFER_SQL).toContain('ALTER TABLE `bank_transactions`');
      expect(TRANSACTIONS_TRANSFER_SQL).toContain('ADD COLUMN `transfer_id` INT NULL');
      expect(TRANSACTIONS_TRANSFER_SQL).toContain('ADD INDEX `idx_bank_transactions_transfer_id` (`transfer_id`)');
      expect(TRANSACTIONS_TRANSFER_SQL).toContain('ADD CONSTRAINT `fk_bank_transactions_transfer_id` FOREIGN KEY (`transfer_id`)');
      expect(TRANSACTIONS_TRANSFER_SQL).toContain('REFERENCES `bank_transfers` (`id`) ON DELETE RESTRICT');
    });
  });

  describe('down', () => {
    it('drops the FK, the index, the column and then the table', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async (sql: string) => (sql.includes('information_schema') ? [{ 1: 1 }] : undefined));

      await migration.down(asQueryRunner(runner));

      const statements = sqls(runner).filter((sql) => !sql.includes('information_schema'));
      expect(statements).toEqual([
        'ALTER TABLE `bank_transactions` DROP FOREIGN KEY `fk_bank_transactions_transfer_id`',
        'ALTER TABLE `bank_transactions` DROP INDEX `idx_bank_transactions_transfer_id`',
        'ALTER TABLE `bank_transactions` DROP COLUMN `transfer_id`',
        'DROP TABLE IF EXISTS `bank_transfers`',
      ]);
    });

    it('skips the guarded drops when nothing exists', async () => {
      const runner = fakeQueryRunner();
      runner.query.mockImplementation(async () => undefined);
      runner.hasColumn.mockResolvedValue(false);

      await migration.down(asQueryRunner(runner));

      const statements = sqls(runner).filter((sql) => !sql.includes('information_schema'));
      expect(statements).toEqual(['DROP TABLE IF EXISTS `bank_transfers`']);
    });
  });
});
