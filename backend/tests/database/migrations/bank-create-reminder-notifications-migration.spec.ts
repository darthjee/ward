import type { Table, TableColumn, TableIndex } from 'typeorm';
import { BankCreateReminderNotifications20270101120035 } from '../../../src/database/migrations/20270101120035-bank-create-reminder-notifications.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

describe('BankCreateReminderNotifications20270101120035', () => {
  const migration = new BankCreateReminderNotifications20270101120035();

  it('adds the in-app flag and its index, then creates the table, writing no rows', async () => {
    const runner = fakeQueryRunner();

    await migration.up(asQueryRunner(runner));

    expect(runner.calls).toEqual(['addColumn', 'createIndex', 'createTable']);
    expect(runner.query).not.toHaveBeenCalled();

    const [columnTable, column] = runner.addColumn.mock.calls[0] as [string, TableColumn];
    expect(columnTable).toBe('bank_reminder_preferences');
    expect(column).toMatchObject({ name: 'in_app_enabled', type: 'boolean', default: false, isNullable: false });

    const [indexTable, index] = runner.createIndex.mock.calls[0] as [string, TableIndex];
    expect(indexTable).toBe('bank_reminder_preferences');
    expect(index.name).toBe('idx_bank_reminder_preferences_in_app_enabled_last_swept_at_id');
    expect(index.columnNames).toEqual(['in_app_enabled', 'last_swept_at', 'id']);
  });

  it('creates the notification table with its columns and indexes, and no foreign keys', async () => {
    const runner = fakeQueryRunner();

    await migration.up(asQueryRunner(runner));

    const table = runner.createTable.mock.calls[0][0] as Table;
    expect(table.name).toBe('bank_reminder_notifications');
    expect(table.columns.map((column) => column.name)).toEqual([
      'id', 'user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date',
      'bill_name', 'account_name', 'amount', 'currency', 'read_at', 'created_at',
    ]);
    expect(table.columns.filter((column) => column.isNullable).map((column) => column.name)).toEqual(['amount', 'read_at']);
    expect(table.findColumnByName('amount')).toMatchObject({ type: 'decimal', precision: 18, scale: 4 });
    expect(table.indices.map((index) => [index.name, index.columnNames, index.isUnique])).toEqual([
      ['idx_bank_reminder_notifications_identity', ['user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date'], true],
      ['idx_bank_reminder_notifications_user_id_created_at_id', ['user_id', 'created_at', 'id'], false],
    ]);
    expect(table.foreignKeys).toEqual([]);
  });

  it('removes only what up added', async () => {
    const runner = fakeQueryRunner();

    await migration.down(asQueryRunner(runner));

    expect(runner.calls).toEqual(['query', 'dropIndex', 'dropColumn']);
    expect(runner.query).toHaveBeenCalledWith('DROP TABLE IF EXISTS `bank_reminder_notifications`');
    expect(runner.dropIndex).toHaveBeenCalledWith('bank_reminder_preferences', 'idx_bank_reminder_preferences_in_app_enabled_last_swept_at_id');
    expect(runner.dropColumn).toHaveBeenCalledWith('bank_reminder_preferences', 'in_app_enabled');
  });
});
