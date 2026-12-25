import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table } from 'typeorm';
import { createdAtColumn, idColumn, updatedAtColumn } from './helpers.js';

const CATEGORIES = 'bank_categories';
const TRANSACTIONS = 'bank_transactions';

/**
 * The generated name key, its two per-owner unique indexes and the exactly-one-owner check,
 * added with raw SQL right after `createTable` (same reasoning and collation as
 * `ACCOUNTS_CONSTRAINTS_SQL`).
 */
export const CATEGORIES_CONSTRAINTS_SQL = `ALTER TABLE \`${CATEGORIES}\`
  ADD COLUMN \`active_name_key\` VARCHAR(255) COLLATE utf8mb4_0900_as_cs
    AS (IF(\`archived_at\` IS NULL, LOWER(\`name\`), NULL)) VIRTUAL,
  ADD UNIQUE INDEX \`idx_bank_categories_user_id_active_name_key\` (\`user_id\`, \`active_name_key\`),
  ADD UNIQUE INDEX \`idx_bank_categories_organization_id_active_name_key\` (\`organization_id\`, \`active_name_key\`),
  ADD CONSTRAINT \`bank_categories_exactly_one_owner\` CHECK ((\`user_id\` IS NULL) <> (\`organization_id\` IS NULL))`;

/** Adds the nullable link from a transaction to its category. */
export const TRANSACTIONS_CATEGORY_SQL = `ALTER TABLE \`${TRANSACTIONS}\`
  ADD COLUMN \`category_id\` INT NULL,
  ADD INDEX \`idx_bank_transactions_category_id\` (\`category_id\`),
  ADD CONSTRAINT \`fk_bank_transactions_category_id\` FOREIGN KEY (\`category_id\`)
    REFERENCES \`${CATEGORIES}\` (\`id\`) ON DELETE RESTRICT`;

/**
 * Creates the Bank module's `bank_categories` table (see
 * `docs/agents/modules/bank/categories.md`) and the nullable `bank_transactions.category_id`
 * link. `user_id` and `organization_id` are **logical** references to `auth` (no FK); exactly one
 * of them is set (DB check). `down` drops the link and then the table with raw SQL, because
 * TypeORM's `dropTable` would try to read the generated column's expression from
 * `typeorm_metadata`; category data is lost on rollback.
 */
export class BankCreateCategories20261225120031 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: CATEGORIES,
        columns: [
          idColumn(),
          { name: 'user_id', type: 'int', isNullable: true },
          { name: 'organization_id', type: 'int', isNullable: true },
          { name: 'name', type: 'varchar', length: '255' },
          { name: 'kind', type: 'varchar', length: '16' },
          { name: 'archived_at', type: 'datetime', isNullable: true },
          createdAtColumn(),
          updatedAtColumn(),
        ],
      }),
      true,
    );

    await queryRunner.query(CATEGORIES_CONSTRAINTS_SQL);
    await queryRunner.query(TRANSACTIONS_CATEGORY_SQL);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await this.#exists(queryRunner, 'TABLE_CONSTRAINTS', 'CONSTRAINT_NAME', 'fk_bank_transactions_category_id')) {
      await queryRunner.query(`ALTER TABLE \`${TRANSACTIONS}\` DROP FOREIGN KEY \`fk_bank_transactions_category_id\``);
    }
    if (await this.#exists(queryRunner, 'STATISTICS', 'INDEX_NAME', 'idx_bank_transactions_category_id')) {
      await queryRunner.query(`ALTER TABLE \`${TRANSACTIONS}\` DROP INDEX \`idx_bank_transactions_category_id\``);
    }
    if (await queryRunner.hasColumn(TRANSACTIONS, 'category_id')) {
      await queryRunner.query(`ALTER TABLE \`${TRANSACTIONS}\` DROP COLUMN \`category_id\``);
    }
    await queryRunner.query(`DROP TABLE IF EXISTS \`${CATEGORIES}\``);
  }

  async #exists(queryRunner: QueryRunner, view: string, column: string, name: string): Promise<boolean> {
    const rows = (await queryRunner.query(
      `SELECT 1 FROM information_schema.\`${view}\` WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND \`${column}\` = ? LIMIT 1`,
      [TRANSACTIONS, name],
    )) as unknown[] | undefined;
    return (rows ?? []).length > 0;
  }
}
