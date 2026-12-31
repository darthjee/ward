import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';
import { createdAtColumn, updatedAtColumn } from './helpers.js';

const CREDIT_CARD_DETAILS = 'bank_credit_card_details';

/**
 * Creates the Bank module's `bank_credit_card_details` table: the 1:1
 * details of a `credit_card` account. `account_id` is both the primary key
 * and a **real** FK to `bank_accounts.id` with `ON DELETE CASCADE`;
 * `paying_account_id` is a real FK with `ON DELETE SET NULL`. No owner
 * column: the owner comes from the account.
 */
export class BankCreateCreditCardDetails20261226120032 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: CREDIT_CARD_DETAILS,
        columns: [
          { name: 'account_id', type: 'int', isPrimary: true },
          { name: 'closing_day', type: 'tinyint', isNullable: true },
          { name: 'due_day', type: 'tinyint', isNullable: true },
          { name: 'bills_from', type: 'date', isNullable: true },
          { name: 'show_in_calendar', type: 'boolean', default: true },
          { name: 'paying_account_id', type: 'int', isNullable: true },
          createdAtColumn(),
          updatedAtColumn(),
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'fk_bank_credit_card_details_account_id',
            columnNames: ['account_id'],
            referencedTableName: 'bank_accounts',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'fk_bank_credit_card_details_paying_account',
            columnNames: ['paying_account_id'],
            referencedTableName: 'bank_accounts',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`${CREDIT_CARD_DETAILS}\``);
  }
}
