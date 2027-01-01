import type { MigrationInterface, QueryRunner } from 'typeorm';

const ACCOUNTS = 'bank_accounts';
const TRANSACTIONS = 'bank_transactions';
const COLUMN = 'classification';

/** Whether the column already exists. */
export const COLUMN_EXISTS_SQL = `SELECT 1 FROM information_schema.\`COLUMNS\`
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND \`COLUMN_NAME\` = ? LIMIT 1`;

/** Adds the nullable column, with no default, index or check constraint. */
export const ADD_COLUMN_SQL = `ALTER TABLE \`${TRANSACTIONS}\` ADD COLUMN \`${COLUMN}\` VARCHAR(16) NULL`;

/** Drops the column. */
export const DROP_COLUMN_SQL = `ALTER TABLE \`${TRANSACTIONS}\` DROP COLUMN \`${COLUMN}\``;

/**
 * Classifies every unclassified row of every investment account from its description, ignoring
 * letter case only: `utf8mb4_0900_bin` keeps accents and spaces significant (`NO PAD`).
 * `updated_at` is assigned to itself so it does not change.
 */
export const BACKFILL_SQL = `UPDATE \`${TRANSACTIONS}\` t
  JOIN \`${ACCOUNTS}\` a ON a.\`id\` = t.\`account_id\` AND a.\`type\` = 'investment'
  SET t.\`${COLUMN}\` = CASE LOWER(t.\`description\`) COLLATE utf8mb4_0900_bin
      WHEN 'application' THEN 'application'
      WHEN 'withdrawal' THEN 'withdrawal'
      WHEN 'yield' THEN 'yield'
      ELSE 'other'
    END,
    t.\`updated_at\` = t.\`updated_at\`
  WHERE t.\`${COLUMN}\` IS NULL`;

/**
 * Adds the nullable `classification` to `bank_transactions` and backfills the rows of investment
 * accounts (archived included, any date); rows of other account types stay `NULL` (see
 * `docs/agents/specs/investment-valuation-history/model.md`). Safe to run again after a partial
 * failure: the column is guarded and only `NULL` rows are filled. `down` drops the column, so
 * classifications are lost.
 */
export class BankAddTransactionsClassification20261231120035 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.#columnExists(queryRunner))) {
      await queryRunner.query(ADD_COLUMN_SQL);
    }

    await queryRunner.query(BACKFILL_SQL);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.#columnExists(queryRunner)) {
      await queryRunner.query(DROP_COLUMN_SQL);
    }
  }

  async #columnExists(queryRunner: QueryRunner): Promise<boolean> {
    const rows = (await queryRunner.query(COLUMN_EXISTS_SQL, [TRANSACTIONS, COLUMN])) as unknown[] | undefined;

    return (rows ?? []).length > 0;
  }
}
