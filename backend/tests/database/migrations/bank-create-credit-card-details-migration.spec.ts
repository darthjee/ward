import type { Table } from 'typeorm';
import { BankCreateCreditCardDetails20261226120032 } from '../../../src/database/migrations/20261226120032-bank-create-credit-card-details.js';
import { asQueryRunner, fakeQueryRunner } from '../../support/database/fake-query-runner.js';

function createdTable(runner: ReturnType<typeof fakeQueryRunner>): Table {
  return runner.createTable.mock.calls[0][0] as Table;
}

describe('BankCreateCreditCardDetails20261226120032', () => {
  const migration = new BankCreateCreditCardDetails20261226120032();

  describe('up', () => {
    it('creates bank_credit_card_details if missing', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(runner.calls).toEqual(['createTable']);
      expect(createdTable(runner).name).toBe('bank_credit_card_details');
      expect(runner.createTable.mock.calls[0][1]).toBe(true);
    });

    it('declares the columns, without any owner column', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(createdTable(runner).columns.map((c) => [c.name, c.type, c.length, c.isNullable])).toEqual([
        ['account_id', 'int', '', false],
        ['closing_day', 'tinyint', '', true],
        ['due_day', 'tinyint', '', true],
        ['bills_from', 'date', '', true],
        ['show_in_calendar', 'boolean', '', false],
        ['paying_account_id', 'int', '', true],
        ['created_at', 'datetime', '', false],
        ['updated_at', 'datetime', '', false],
      ]);
    });

    it('uses account_id as the (non-generated) primary key', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      const accountId = createdTable(runner).columns.find((c) => c.name === 'account_id');
      expect(accountId?.isPrimary).toBe(true);
      expect(accountId?.isGenerated).toBe(false);
    });

    it('defaults show_in_calendar to true', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      const column = createdTable(runner).columns.find((c) => c.name === 'show_in_calendar');
      expect(column?.default).toBe(true);
    });

    it('adds the CASCADE and SET NULL FKs to bank_accounts', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(
        createdTable(runner).foreignKeys.map((fk) => [fk.name, fk.columnNames, fk.referencedTableName, fk.referencedColumnNames, fk.onDelete]),
      ).toEqual([
        ['fk_bank_credit_card_details_account_id', ['account_id'], 'bank_accounts', ['id'], 'CASCADE'],
        ['fk_bank_credit_card_details_paying_account', ['paying_account_id'], 'bank_accounts', ['id'], 'SET NULL'],
      ]);
    });
  });

  describe('down', () => {
    it('drops the table with raw SQL', async () => {
      const runner = fakeQueryRunner();

      await migration.down(asQueryRunner(runner));

      expect(runner.query).toHaveBeenCalledWith('DROP TABLE IF EXISTS `bank_credit_card_details`');
    });
  });
});
