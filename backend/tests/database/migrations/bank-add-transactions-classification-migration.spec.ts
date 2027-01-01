import {
  ADD_COLUMN_SQL,
  BACKFILL_SQL,
  BankAddTransactionsClassification20261231120035,
  COLUMN_EXISTS_SQL,
  DROP_COLUMN_SQL,
} from '../../../src/database/migrations/20261231120035-bank-add-transactions-classification.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

function runnerWith(columnExists: boolean) {
  const runner = fakeQueryRunner();
  runner.query.mockImplementation(async (sql: string) => (sql === COLUMN_EXISTS_SQL && columnExists ? [{ 1: 1 }] : []));

  return runner;
}

function sqls(runner: ReturnType<typeof fakeQueryRunner>): string[] {
  return runner.query.mock.calls.map((call) => call[0] as string);
}

describe('BankAddTransactionsClassification20261231120035', () => {
  const migration = new BankAddTransactionsClassification20261231120035();

  describe('up', () => {
    it('adds the column and then backfills it', async () => {
      const runner = runnerWith(false);

      await migration.up(asQueryRunner(runner));

      expect(sqls(runner)).toEqual([COLUMN_EXISTS_SQL, ADD_COLUMN_SQL, BACKFILL_SQL]);
      expect(runner.query.mock.calls[0][1]).toEqual(['bank_transactions', 'classification']);
    });

    it('only backfills when the column already exists', async () => {
      const runner = runnerWith(true);

      await migration.up(asQueryRunner(runner));

      expect(sqls(runner)).toEqual([COLUMN_EXISTS_SQL, BACKFILL_SQL]);
    });

    it('fills only NULL investment rows, ignoring case only and keeping updated_at', () => {
      expect(ADD_COLUMN_SQL).toContain('ADD COLUMN `classification` VARCHAR(16) NULL');
      expect(BACKFILL_SQL).toContain('a.`type` = \'investment\'');
      expect(BACKFILL_SQL).toContain('LOWER(t.`description`) COLLATE utf8mb4_0900_bin');
      expect(BACKFILL_SQL).toContain('t.`updated_at` = t.`updated_at`');
      expect(BACKFILL_SQL).toContain('WHERE t.`classification` IS NULL');
      expect(BACKFILL_SQL).not.toContain('archived_at');
    });
  });

  describe('down', () => {
    it('drops the column', async () => {
      const runner = runnerWith(true);

      await migration.down(asQueryRunner(runner));

      expect(sqls(runner)).toEqual([COLUMN_EXISTS_SQL, DROP_COLUMN_SQL]);
    });

    it('does nothing when the column is gone', async () => {
      const runner = runnerWith(false);

      await migration.down(asQueryRunner(runner));

      expect(sqls(runner)).toEqual([COLUMN_EXISTS_SQL]);
    });
  });
});
