import type { TableColumn } from 'typeorm';
import { BankAddTransactionsCounterparty20261224120030 } from '../../../src/database/migrations/20261224120030-bank-add-transactions-counterparty.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

describe('BankAddTransactionsCounterparty20261224120030', () => {
  const migration = new BankAddTransactionsCounterparty20261224120030();

  describe('up', () => {
    it('only adds the column (no backfill)', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(runner.calls).toEqual(['addColumn']);
    });

    it('adds counterparty as a nullable varchar(255) with no default', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      const [table, column] = runner.addColumn.mock.calls[0] as [string, TableColumn];
      expect(table).toBe('bank_transactions');
      expect([column.name, column.type, column.length, column.isNullable, column.default]).toEqual([
        'counterparty',
        'varchar',
        '255',
        true,
        undefined,
      ]);
    });
  });

  describe('down', () => {
    it('drops the column', async () => {
      const runner = fakeQueryRunner();

      await migration.down(asQueryRunner(runner));

      expect(runner.calls).toEqual(['dropColumn']);
      expect(runner.dropColumn).toHaveBeenCalledWith('bank_transactions', 'counterparty');
    });
  });
});
