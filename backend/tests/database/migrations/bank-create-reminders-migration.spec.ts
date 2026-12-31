import type { Table } from 'typeorm';
import { BankCreateReminders20261231120033 } from '../../../src/database/migrations/20261231120033-bank-create-reminders.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

describe('BankCreateReminders20261231120033', () => {
  const migration = new BankCreateReminders20261231120033();

  it('creates both tables with their indexes and writes no rows', async () => {
    const runner = fakeQueryRunner();

    await migration.up(asQueryRunner(runner));

    expect(runner.calls).toEqual(['createTable', 'createTable']);
    const tables = runner.createTable.mock.calls.map((call) => call[0] as Table);
    expect(tables.map((table) => table.name)).toEqual(['bank_reminder_preferences', 'bank_reminder_deliveries']);
    expect(tables.flatMap((table) => table.indices.map((index) => [index.columnNames, index.isUnique]))).toEqual([
      [['user_id'], true],
      [['enabled', 'last_swept_at', 'id'], false],
      [['user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date', 'lead_days'], true],
    ]);
    expect(tables.flatMap((table) => table.foreignKeys)).toEqual([]);
  });

  it('drops both tables on down', async () => {
    const runner = fakeQueryRunner();

    await migration.down(asQueryRunner(runner));

    expect(runner.query.mock.calls.map((call) => call[0])).toEqual([
      'DROP TABLE IF EXISTS `bank_reminder_deliveries`',
      'DROP TABLE IF EXISTS `bank_reminder_preferences`',
    ]);
  });
});
