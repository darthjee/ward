import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table } from 'typeorm';
import { createdAtColumn, idColumn, updatedAtColumn } from './helpers.js';

const PREFERENCES = 'bank_reminder_preferences';
const DELIVERIES = 'bank_reminder_deliveries';

/**
 * Creates the Bank module's bill-reminder tables (see
 * `docs/agents/specs/bill-reminders/model.md`). `user_id` and the source ids are **logical**
 * references (no FK, no owner column added elsewhere). Purely additive: no rows, no backfill.
 * `down` drops both tables; preferences and delivery history are lost on rollback.
 */
export class BankCreateReminders20261231120033 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: PREFERENCES,
        columns: [
          idColumn(),
          { name: 'user_id', type: 'int' },
          { name: 'enabled', type: 'boolean', default: false },
          { name: 'lead_days', type: 'int', default: 3 },
          { name: 'last_swept_at', type: 'datetime', isNullable: true },
          createdAtColumn(),
          updatedAtColumn(),
        ],
        indices: [
          { name: 'idx_bank_reminder_preferences_user_id', columnNames: ['user_id'], isUnique: true },
          { name: 'idx_bank_reminder_preferences_enabled_last_swept_at_id', columnNames: ['enabled', 'last_swept_at', 'id'] },
        ],
      }),
      true,
    );

    await queryRunner.createTable(
      new Table({
        name: DELIVERIES,
        columns: [
          idColumn(),
          { name: 'user_id', type: 'int' },
          { name: 'kind', type: 'varchar', length: '16' },
          { name: 'source_account_id', type: 'int' },
          { name: 'source_bill_id', type: 'int' },
          { name: 'nominal_date', type: 'date' },
          { name: 'lead_days', type: 'int' },
          { name: 'status', type: 'varchar', length: '16' },
          { name: 'attempt_count', type: 'int' },
          { name: 'sending_started_at', type: 'datetime', isNullable: true },
          { name: 'sent_at', type: 'datetime', isNullable: true },
          { name: 'failed_at', type: 'datetime', isNullable: true },
          { name: 'last_error_code', type: 'varchar', length: '32', isNullable: true },
          createdAtColumn(),
          updatedAtColumn(),
        ],
        indices: [
          {
            name: 'idx_bank_reminder_deliveries_identity_lead_days',
            columnNames: ['user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date', 'lead_days'],
            isUnique: true,
          },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`${DELIVERIES}\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`${PREFERENCES}\``);
  }
}
