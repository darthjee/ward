import type { DataSource } from 'typeorm';
import { REMINDER_DELIVERIES, REMINDER_NOTIFICATIONS, REMINDER_PREFERENCES } from '../../support/database/integration/bank-seed.js';
import { columnInfo, indexColumns, indexNames, tableNames } from '../../support/database/integration/schema-inspection.js';
import { createTestDataSource, resetDatabase, runMigrationsUpTo } from '../../support/database/integration/test-data-source.js';

const IDENTITY_INDEX = 'idx_bank_reminder_notifications_identity';
const LIST_INDEX = 'idx_bank_reminder_notifications_user_id_created_at_id';
const IN_APP_INDEX = 'idx_bank_reminder_preferences_in_app_enabled_last_swept_at_id';

describe('bank reminder notification schema (MySQL)', () => {
  let ds: DataSource;

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await runMigrationsUpTo(ds, 'BankCreateTransferSchedules20261231120034');
    await ds.query(`INSERT INTO ${REMINDER_PREFERENCES} (user_id, enabled, lead_days) VALUES (1, 1, 7)`);
    await ds.query(
      `INSERT INTO ${REMINDER_DELIVERIES} (user_id, kind, source_account_id, source_bill_id, nominal_date, lead_days, status, attempt_count)
       VALUES (1, 'debt', 2, 0, '2026-03-10', 7, 'sent', 1)`,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  const preferences = (): Promise<unknown[]> => ds.query(`SELECT * FROM ${REMINDER_PREFERENCES} ORDER BY id`);
  const deliveries = (): Promise<unknown[]> => ds.query(`SELECT * FROM ${REMINDER_DELIVERIES} ORDER BY id`);
  const migrate = async (): Promise<void> => {
    await runMigrationsUpTo(ds, 'BankCreateReminderNotifications20270101120035');
  };
  const notify = (userId: number, sourceBillId: number | null, nominalDate = '2026-03-10') => ds.query(
    `INSERT INTO ${REMINDER_NOTIFICATIONS}
       (user_id, kind, source_account_id, source_bill_id, nominal_date, bill_name, account_name, amount, currency)
     VALUES (?, 'debt', 2, ?, ?, 'Loan', 'Loan', NULL, 'BRL')`,
    [userId, sourceBillId, nominalDate],
  );

  it('keeps existing preferences and deliveries, opting nobody in', async () => {
    const [preference] = await preferences();
    const delivery = await deliveries();

    await migrate();

    expect(await preferences()).toEqual([{ ...(preference as object), in_app_enabled: 0 }]);
    expect(await deliveries()).toEqual(delivery);
    expect(await ds.query(`SELECT * FROM ${REMINDER_NOTIFICATIONS}`)).toEqual([]);
  });

  it('creates the columns and indexes', async () => {
    await migrate();

    expect(await columnInfo(ds, REMINDER_PREFERENCES, 'in_app_enabled')).toMatchObject({ type: 'tinyint(1)', nullable: false });
    expect(await columnInfo(ds, REMINDER_NOTIFICATIONS, 'source_bill_id')).toMatchObject({ type: 'int', nullable: false });
    expect(await columnInfo(ds, REMINDER_NOTIFICATIONS, 'amount')).toMatchObject({ type: 'decimal(18,4)', nullable: true });
    expect(await columnInfo(ds, REMINDER_NOTIFICATIONS, 'read_at')).toMatchObject({ type: 'datetime', nullable: true });
    expect(await columnInfo(ds, REMINDER_NOTIFICATIONS, 'updated_at')).toBeUndefined();
    expect(await indexColumns(ds, REMINDER_PREFERENCES, IN_APP_INDEX)).toEqual(['in_app_enabled', 'last_swept_at', 'id']);
    expect(await indexColumns(ds, REMINDER_NOTIFICATIONS, IDENTITY_INDEX))
      .toEqual(['user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date']);
    expect(await indexColumns(ds, REMINDER_NOTIFICATIONS, LIST_INDEX)).toEqual(['user_id', 'created_at', 'id']);
  });

  it('rejects a second row with the same identity, debt rows with source bill 0 included', async () => {
    await migrate();
    await notify(1, 0);

    await expect(notify(1, 0)).rejects.toThrow(/Duplicate entry/);
    await expect(notify(1, null)).rejects.toThrow(/cannot be null/);
    await expect(notify(2, 0)).resolves.toBeDefined();
    await expect(notify(1, 0, '2026-04-10')).resolves.toBeDefined();
  });

  it('removes only the table, flag and index on the way down', async () => {
    const preference = await preferences();
    const delivery = await deliveries();
    await migrate();

    await ds.undoLastMigration();

    expect(await tableNames(ds)).not.toContain(REMINDER_NOTIFICATIONS);
    expect(await columnInfo(ds, REMINDER_PREFERENCES, 'in_app_enabled')).toBeUndefined();
    expect(await indexNames(ds, REMINDER_PREFERENCES)).not.toContain(IN_APP_INDEX);
    expect(await preferences()).toEqual(preference);
    expect(await deliveries()).toEqual(delivery);
  });
});
