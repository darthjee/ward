import type { MigrationInterface, QueryRunner } from 'typeorm';
import { TableColumn } from 'typeorm';

const TABLE_NAME = 'bank_transactions';
const COLUMN_NAME = 'counterparty';

/**
 * Adds the nullable `counterparty` `VARCHAR(255)` to `bank_transactions`: the free-text payee or
 * counterparty of a transaction, set and cleared the same way as `description`/`notes`. Existing
 * rows stay `NULL` (no backfill); no index.
 */
export class BankAddTransactionsCounterparty20261224120030 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      TABLE_NAME,
      new TableColumn({ name: COLUMN_NAME, type: 'varchar', length: '255', isNullable: true }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn(TABLE_NAME, COLUMN_NAME);
  }
}
