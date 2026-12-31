import type { DataSource } from 'typeorm';
import { REMINDER_DELIVERIES, REMINDER_PREFERENCES } from '../../support/database/integration/bank-seed.js';
import { columnInfo, indexColumns, indexNames, tableNames } from '../../support/database/integration/schema-inspection.js';
import { createTestDataSource, resetDatabase, runMigrationsUpTo } from '../../support/database/integration/test-data-source.js';

describe('bank reminder schema (MySQL)', () => {
  let ds: DataSource;

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await runMigrationsUpTo(ds, 'BankCreateReminders20261231120033');
  });

  afterAll(async () => {
    await ds.destroy();
  });

  const reminderTables = async (): Promise<string[]> =>
    (await tableNames(ds)).filter((name) => name.startsWith('bank_reminder_'));
  const count = async (table: string): Promise<number> => {
    const [{ total }] = await ds.query(`SELECT COUNT(*) AS total FROM ${table}`);
    return Number(total);
  };
  const prefer = (userId: number) =>
    ds.query(`INSERT INTO ${REMINDER_PREFERENCES} (user_id, enabled, lead_days) VALUES (?, 1, 3)`, [userId]);
  const deliver = (kind: string, sourceBillId: number | null, leadDays = 3) => ds.query(
    `INSERT INTO ${REMINDER_DELIVERIES} (user_id, kind, source_account_id, source_bill_id, nominal_date, lead_days, status, attempt_count)
     VALUES (1, ?, 2, ?, '2026-03-10', ?, 'sending', 1)`,
    [kind, sourceBillId, leadDays],
  );

  it('creates both tables empty, and drops them on the way down', async () => {
    expect(await reminderTables()).toEqual([REMINDER_DELIVERIES, REMINDER_PREFERENCES]);
    expect(await count(REMINDER_PREFERENCES)).toBe(0);
    expect(await count(REMINDER_DELIVERIES)).toBe(0);

    await ds.undoLastMigration();

    expect(await reminderTables()).toEqual([]);
  });

  it('creates the columns and indexes', async () => {
    expect(await columnInfo(ds, REMINDER_PREFERENCES, 'last_swept_at')).toMatchObject({ type: 'datetime', nullable: true });
    expect(await columnInfo(ds, REMINDER_DELIVERIES, 'source_bill_id')).toMatchObject({ type: 'int', nullable: false });
    expect(await columnInfo(ds, REMINDER_DELIVERIES, 'nominal_date')).toMatchObject({ type: 'date', nullable: false });
    expect(await indexColumns(ds, REMINDER_PREFERENCES, 'idx_bank_reminder_preferences_enabled_last_swept_at_id'))
      .toEqual(['enabled', 'last_swept_at', 'id']);
    expect(await indexColumns(ds, REMINDER_DELIVERIES, 'idx_bank_reminder_deliveries_identity_lead_days'))
      .toEqual(['user_id', 'kind', 'source_account_id', 'source_bill_id', 'nominal_date', 'lead_days']);
    expect(await indexNames(ds, REMINDER_DELIVERIES)).toHaveLength(2);
  });

  it('allows one preference per user', async () => {
    await prefer(1);

    await expect(prefer(1)).rejects.toThrow(/Duplicate entry/);
    await expect(prefer(2)).resolves.toBeDefined();
  });

  it('rejects a duplicate delivery key, debt rows with source bill 0 included', async () => {
    await deliver('debt', 0);

    await expect(deliver('debt', 0)).rejects.toThrow(/Duplicate entry/);
    await expect(deliver('debt', 0, 7)).resolves.toBeDefined();
    await expect(deliver('debt', null)).rejects.toThrow(/cannot be null/);
  });
});
