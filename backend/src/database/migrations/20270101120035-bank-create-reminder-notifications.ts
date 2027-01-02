import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableColumn, TableIndex } from 'typeorm';
import { createdAtColumn, idColumn } from './helpers.js';

const PREFERENCES = 'bank_reminder_preferences';
const NOTIFICATIONS = 'bank_reminder_notifications';
const IN_APP_COLUMN = 'in_app_enabled';
const IN_APP_INDEX = 'idx_bank_reminder_preferences_in_app_enabled_last_swept_at_id';

/**
 * Adds the storage of the in-app reminder channel (see
 * `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/model.md`):
 * - `bank_reminder_preferences.in_app_enabled`, `false` for everybody, with the index the sweep
 *   needs to select in-app preferences by cursor;
 * - `bank_reminder_notifications`, one row per delivered occurrence, unique by identity. Every id
 *   is a **logical** reference (no FK); the row has no `updated_at`.
 *
 * Purely additive: no rows, no backfill, and `bank_reminder_deliveries` is not touched. `down`
 * removes only what `up` added; the notifications and the in-app opt-ins are lost on rollback.
 */
export class BankCreateReminderNotifications20270101120035 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      PREFERENCES,
      new TableColumn({ name: IN_APP_COLUMN, type: 'boolean', default: false }),
    );
    await queryRunner.createIndex(
      PREFERENCES,
      new TableIndex({ name: IN_APP_INDEX, columnNames: [IN_APP_COLUMN, 'last_swept_at', 'id'] }),
    );
    await queryRunner.createTable(
      new Table({
        name: NOTIFICATIONS,
        columns: [
          idColumn(),
          { name: 'user_id', type: 'int' },
          { name: 'kind', type: 'varchar', length: '16' },
          { name: 'source_account_id', type: 'int' },
          { name: 'source_bill_id', type: 'int' },
          { name: 'nominal_date', type: 'date' },
          { name: 'bill_name', type: 'varchar', length: '255' },
          { name: 'account_name', type: 'varchar', length: '255' },
          { name: 'amount', type: 'decimal', precision: 18, scale: 4, isNullable: true },
          { name: 'currency', type: 'char', length: '3' },
          { name: 'read_at', type: 'datetime', isNullable: true },
          createdAtColumn(),
        ],
        indices: [
          {
            name: 'idx_bank_reminder_notifications_identity',
            columnNames: ['user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date'],
            isUnique: true,
          },
          { name: 'idx_bank_reminder_notifications_user_id_created_at_id', columnNames: ['user_id', 'created_at', 'id'] },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`${NOTIFICATIONS}\``);
    await queryRunner.dropIndex(PREFERENCES, IN_APP_INDEX);
    await queryRunner.dropColumn(PREFERENCES, IN_APP_COLUMN);
  }
}
