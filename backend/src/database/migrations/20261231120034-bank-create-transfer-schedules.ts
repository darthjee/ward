import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';
import { createdAtColumn, idColumn, updatedAtColumn } from './helpers.js';

const SCHEDULES = 'bank_transfer_schedules';
const OCCURRENCES = 'bank_transfer_occurrences';

/**
 * @param {string} table - The referencing table.
 * @param {string} column - The FK column.
 * @param {string} referencedTable - The referenced table (its `id`).
 * @param {string} onDelete - The delete rule.
 * @returns {TableForeignKey} The FK, named `fk_<table>_<column>`.
 */
function foreignKey(table: string, column: string, referencedTable: string, onDelete: string): TableForeignKey {
  return new TableForeignKey({
    name: `fk_${table}_${column}`,
    columnNames: [column],
    referencedTableName: referencedTable,
    referencedColumnNames: ['id'],
    onDelete,
  });
}

/**
 * Creates the Bank module's recurring-transfer tables (see
 * `docs/agents/specs/recurring-transfers/model.md`):
 * - `bank_transfer_schedules`, owned through its source account (no owner columns), with both
 *   account FKs `ON DELETE CASCADE`;
 * - `bank_transfer_occurrences`, one row per recorded nominal date, unique per schedule by
 *   nominal date and by period, with its pair in `transfer_id` (`ON DELETE SET NULL`).
 *
 * Purely additive: no column on an existing table, no rows, no backfill. `down` drops both
 * tables (occurrences first); generated pairs and their transactions survive.
 */
export class BankCreateTransferSchedules20261231120034 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: SCHEDULES,
        columns: [
          idColumn(),
          { name: 'source_account_id', type: 'int' },
          { name: 'destination_account_id', type: 'int' },
          { name: 'amount', type: 'bigint' },
          { name: 'currency', type: 'char', length: '3' },
          { name: 'description', type: 'varchar', length: '255', isNullable: true },
          { name: 'notes', type: 'text', isNullable: true },
          { name: 'frequency', type: 'varchar', length: '16' },
          { name: 'due_day', type: 'tinyint' },
          { name: 'due_month', type: 'tinyint', isNullable: true },
          { name: 'starts_on', type: 'date' },
          { name: 'ends_on', type: 'date', isNullable: true },
          { name: 'eligible_from', type: 'date' },
          { name: 'status', type: 'varchar', length: '16' },
          { name: 'last_swept_on', type: 'date', isNullable: true },
          createdAtColumn(),
          updatedAtColumn(),
        ],
        indices: [
          { name: 'idx_bank_transfer_schedules_status_last_swept_on_id', columnNames: ['status', 'last_swept_on', 'id'] },
          { name: 'idx_bank_transfer_schedules_source_account_id', columnNames: ['source_account_id'] },
          { name: 'idx_bank_transfer_schedules_destination_account_id', columnNames: ['destination_account_id'] },
        ],
        foreignKeys: [
          foreignKey(SCHEDULES, 'source_account_id', 'bank_accounts', 'CASCADE'),
          foreignKey(SCHEDULES, 'destination_account_id', 'bank_accounts', 'CASCADE'),
        ],
      }),
      true,
    );

    await queryRunner.createTable(
      new Table({
        name: OCCURRENCES,
        columns: [
          idColumn(),
          { name: 'schedule_id', type: 'int' },
          { name: 'nominal_date', type: 'date' },
          { name: 'period_key', type: 'varchar', length: '7' },
          { name: 'effective_date', type: 'date' },
          { name: 'state', type: 'varchar', length: '16' },
          { name: 'reason', type: 'varchar', length: '32', isNullable: true },
          { name: 'attempt_count', type: 'int', default: 0 },
          { name: 'failed_on', type: 'date', isNullable: true },
          { name: 'transfer_id', type: 'int', isNullable: true },
          createdAtColumn(),
          updatedAtColumn(),
        ],
        indices: [
          { name: 'uq_bank_transfer_occurrences_nominal_date', columnNames: ['schedule_id', 'nominal_date'], isUnique: true },
          { name: 'uq_bank_transfer_occurrences_period_key', columnNames: ['schedule_id', 'period_key'], isUnique: true },
          { name: 'uq_bank_transfer_occurrences_transfer_id', columnNames: ['transfer_id'], isUnique: true },
        ],
        foreignKeys: [
          foreignKey(OCCURRENCES, 'schedule_id', SCHEDULES, 'CASCADE'),
          foreignKey(OCCURRENCES, 'transfer_id', 'bank_transfers', 'SET NULL'),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`${OCCURRENCES}\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`${SCHEDULES}\``);
  }
}
