import type { Table } from 'typeorm';
import { BankCreateTransferSchedules20261231120034 } from '../../../src/database/migrations/20261231120034-bank-create-transfer-schedules.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

describe('BankCreateTransferSchedules20261231120034', () => {
  const migration = new BankCreateTransferSchedules20261231120034();

  it('creates both tables with their indexes and FKs and writes no rows', async () => {
    const runner = fakeQueryRunner();

    await migration.up(asQueryRunner(runner));

    expect(runner.calls).toEqual(['createTable', 'createTable']);
    const tables = runner.createTable.mock.calls.map((call) => call[0] as Table);
    expect(tables.map((table) => table.name)).toEqual(['bank_transfer_schedules', 'bank_transfer_occurrences']);
    expect(tables.flatMap((table) => table.indices.map((index) => [index.columnNames, index.isUnique]))).toEqual([
      [['status', 'last_swept_on', 'id'], false],
      [['source_account_id'], false],
      [['destination_account_id'], false],
      [['schedule_id', 'nominal_date'], true],
      [['schedule_id', 'period_key'], true],
      [['transfer_id'], true],
    ]);
    expect(tables.flatMap((table) => table.foreignKeys.map((key) => [key.columnNames[0], key.referencedTableName, key.onDelete]))).toEqual([
      ['source_account_id', 'bank_accounts', 'CASCADE'],
      ['destination_account_id', 'bank_accounts', 'CASCADE'],
      ['schedule_id', 'bank_transfer_schedules', 'CASCADE'],
      ['transfer_id', 'bank_transfers', 'SET NULL'],
    ]);
  });

  it('drops both tables on down', async () => {
    const runner = fakeQueryRunner();

    await migration.down(asQueryRunner(runner));

    expect(runner.query.mock.calls.map((call) => call[0])).toEqual([
      'DROP TABLE IF EXISTS `bank_transfer_occurrences`',
      'DROP TABLE IF EXISTS `bank_transfer_schedules`',
    ]);
  });
});
