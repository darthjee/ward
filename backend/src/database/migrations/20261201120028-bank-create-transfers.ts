import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table } from 'typeorm';
import { createdAtColumn, idColumn, updatedAtColumn } from './helpers.js';

const TRANSFERS = 'bank_transfers';
const TRANSACTIONS = 'bank_transactions';

/**
 * Adds the nullable link from a transaction to the transfer it is one leg of. Raw SQL (as
 * `TRANSACTIONS_RECONCILIATION_SQL`) because TypeORM's `getTable` would read the missing
 * `typeorm_metadata` table. `ON DELETE RESTRICT` is written explicitly (InnoDB's default
 * `NO ACTION` behaves the same) so a raw transfer delete can never remove ledger rows.
 */
export const TRANSACTIONS_TRANSFER_SQL = `ALTER TABLE \`${TRANSACTIONS}\`
  ADD COLUMN \`transfer_id\` INT NULL,
  ADD INDEX \`idx_bank_transactions_transfer_id\` (\`transfer_id\`),
  ADD CONSTRAINT \`fk_bank_transactions_transfer_id\` FOREIGN KEY (\`transfer_id\`)
    REFERENCES \`${TRANSFERS}\` (\`id\`) ON DELETE RESTRICT`;

/**
 * Creates the Bank module's `bank_transfers` table (links two transactions of the same owner as
 * one transfer; no owner columns — a transfer inherits its owner from its transactions) and the
 * nullable `bank_transactions.transfer_id` link. Purely additive, no backfill. `down` drops the
 * link and then the table defensively; links are lost on rollback, transactions survive.
 */
export class BankCreateTransfers20261201120028 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: TRANSFERS,
        columns: [idColumn(), createdAtColumn(), updatedAtColumn()],
      }),
      true,
    );

    await queryRunner.query(TRANSACTIONS_TRANSFER_SQL);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.#exists(queryRunner, 'TABLE_CONSTRAINTS', 'CONSTRAINT_NAME', 'fk_bank_transactions_transfer_id')) {
      await queryRunner.query(`ALTER TABLE \`${TRANSACTIONS}\` DROP FOREIGN KEY \`fk_bank_transactions_transfer_id\``);
    }
    if (await this.#exists(queryRunner, 'STATISTICS', 'INDEX_NAME', 'idx_bank_transactions_transfer_id')) {
      await queryRunner.query(`ALTER TABLE \`${TRANSACTIONS}\` DROP INDEX \`idx_bank_transactions_transfer_id\``);
    }
    if (await queryRunner.hasColumn(TRANSACTIONS, 'transfer_id')) {
      await queryRunner.query(`ALTER TABLE \`${TRANSACTIONS}\` DROP COLUMN \`transfer_id\``);
    }
    await queryRunner.query(`DROP TABLE IF EXISTS \`${TRANSFERS}\``);
  }

  async #exists(queryRunner: QueryRunner, view: string, column: string, name: string): Promise<boolean> {
    const rows = (await queryRunner.query(
      `SELECT 1 FROM information_schema.\`${view}\` WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND \`${column}\` = ? LIMIT 1`,
      [TRANSACTIONS, name],
    )) as unknown[] | undefined;
    return (rows ?? []).length > 0;
  }
}
