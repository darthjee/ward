import type { DataSource } from 'typeorm';
import {
  ACCOUNTS,
  insertAccount,
  insertTransaction,
  insertTransfer,
  TRANSACTIONS,
  TRANSFER_OCCURRENCES,
  TRANSFER_SCHEDULES,
  TRANSFERS,
} from '../../support/database/integration/bank-seed.js';
import { columnInfo, indexColumns, tableNames } from '../../support/database/integration/schema-inspection.js';
import { createTestDataSource, resetDatabase, runMigrationsUpTo } from '../../support/database/integration/test-data-source.js';

describe('bank transfer schedule schema (MySQL)', () => {
  let ds: DataSource;
  let source: number;
  let destination: number;

  beforeAll(async () => {
    ds = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(ds);
    await runMigrationsUpTo(ds, 'BankCreateReminders20261231120033');
    source = await insertAccount(ds, { userId: 1 }, 'Source');
    destination = await insertAccount(ds, { userId: 1 }, 'Destination');
    await insertTransaction(ds, source);
    await runMigrationsUpTo(ds, 'BankCreateTransferSchedules20261231120034');
  });

  afterAll(async () => {
    await ds.destroy();
  });

  const count = async (table: string): Promise<number> => {
    const [{ total }] = await ds.query(`SELECT COUNT(*) AS total FROM ${table}`);
    return Number(total);
  };
  const schedule = async (): Promise<number> => {
    const result: { insertId: number } = await ds.query(
      `INSERT INTO ${TRANSFER_SCHEDULES}
       (source_account_id, destination_account_id, amount, currency, frequency, due_day, starts_on, eligible_from, status)
       VALUES (?, ?, 1000, 'BRL', 'monthly', 10, '2026-01-01', '2026-01-01', 'active')`,
      [source, destination],
    );
    return result.insertId;
  };
  const occurrence = (scheduleId: number, nominal: string, period: string, transferId: number | null = null) => ds.query(
    `INSERT INTO ${TRANSFER_OCCURRENCES} (schedule_id, nominal_date, period_key, effective_date, state, transfer_id)
     VALUES (?, ?, ?, ?, 'generated', ?)`,
    [scheduleId, nominal, period, nominal, transferId],
  );

  it('creates the tables empty on upgrade and keeps transactions on the way down', async () => {
    expect(await count(TRANSFER_SCHEDULES)).toBe(0);
    expect(await count(TRANSFER_OCCURRENCES)).toBe(0);
    await schedule();

    await ds.undoLastMigration();

    expect((await tableNames(ds)).filter((name) => /^bank_transfer_/.test(name))).toEqual([]);
    expect(await count(TRANSACTIONS)).toBe(1);
  });

  it('creates the columns and indexes', async () => {
    expect(await columnInfo(ds, TRANSFER_SCHEDULES, 'amount')).toMatchObject({ type: 'bigint', nullable: false });
    expect(await columnInfo(ds, TRANSFER_SCHEDULES, 'due_month')).toMatchObject({ nullable: true });
    expect(await columnInfo(ds, TRANSFER_SCHEDULES, 'eligible_from')).toMatchObject({ type: 'date', nullable: false });
    expect(await columnInfo(ds, TRANSFER_OCCURRENCES, 'transfer_id')).toMatchObject({ nullable: true });
    expect(await indexColumns(ds, TRANSFER_SCHEDULES, 'idx_bank_transfer_schedules_status_last_swept_on_id'))
      .toEqual(['status', 'last_swept_on', 'id']);
  });

  it('rejects a second row for a nominal date or a period of one schedule', async () => {
    const id = await schedule();
    const other = await schedule();
    await occurrence(id, '2026-03-10', '2026-03');

    await expect(occurrence(id, '2026-03-10', '2026-04')).rejects.toThrow(/Duplicate entry/);
    await expect(occurrence(id, '2026-03-11', '2026-03')).rejects.toThrow(/Duplicate entry/);
    await expect(occurrence(other, '2026-03-10', '2026-03')).resolves.toBeDefined();
  });

  it('keeps one occurrence per transfer and nulls it when the transfer is deleted', async () => {
    const id = await schedule();
    const transferId = await insertTransfer(ds);
    await occurrence(id, '2026-03-10', '2026-03', transferId);
    await expect(occurrence(id, '2026-04-10', '2026-04', transferId)).rejects.toThrow(/Duplicate entry/);

    await ds.query(`DELETE FROM ${TRANSFERS} WHERE id = ?`, [transferId]);

    const rows = await ds.query(`SELECT state, transfer_id FROM ${TRANSFER_OCCURRENCES}`);
    expect(rows).toEqual([{ state: 'generated', transfer_id: null }]);
  });

  it('cascades from a schedule to its occurrences', async () => {
    const id = await schedule();
    await occurrence(id, '2026-03-10', '2026-03');

    await ds.query(`DELETE FROM ${TRANSFER_SCHEDULES} WHERE id = ?`, [id]);

    expect(await count(TRANSFER_OCCURRENCES)).toBe(0);
  });

  it.each(['source', 'destination'])('cascades from the %s account', async (side) => {
    await ds.query(`DELETE FROM ${TRANSACTIONS}`);
    await occurrence(await schedule(), '2026-03-10', '2026-03');

    await ds.query(`DELETE FROM ${ACCOUNTS} WHERE id = ?`, [side === 'source' ? source : destination]);

    expect(await count(TRANSFER_SCHEDULES)).toBe(0);
    expect(await count(TRANSFER_OCCURRENCES)).toBe(0);
  });
});
