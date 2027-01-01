import type { DataSource } from 'typeorm';
import { TransferOccurrence } from '../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferOccurrenceQuery } from '../../../src/bank/transfer-schedules/transfer-occurrence.query.js';
import {
  insertAccount,
  insertTransfer,
  TRANSACTIONS,
  TRANSFER_OCCURRENCES,
  TRANSFER_SCHEDULES,
} from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;
const BOB = { kind: 'user', userId: 2 } as const;

describe('transfer occurrences (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;
  let query: TransferOccurrenceQuery;

  beforeAll(() => {
    ds = dataSource();
    query = new TransferOccurrenceQuery(ds.getRepository(TransferOccurrence));
  });

  async function seed(): Promise<{ scheduleId: number; source: number; transferId: number }> {
    const source = await insertAccount(ds, { userId: 1 }, 'Source');
    const destination = await insertAccount(ds, { userId: 1 }, 'Destination');
    const transferId = await insertTransfer(ds);
    for (const [accountId, amount] of [[destination, 100], [source, -100]]) {
      await ds.query(
        `INSERT INTO ${TRANSACTIONS} (account_id, date, amount, description, transfer_id) VALUES (?, '2027-01-05', ?, 'x', ?)`,
        [accountId, amount, transferId],
      );
    }
    const { insertId: scheduleId }: { insertId: number } = await ds.query(
      `INSERT INTO ${TRANSFER_SCHEDULES}
       (source_account_id, destination_account_id, amount, currency, frequency, due_day, starts_on, eligible_from, status)
       VALUES (?, ?, 100, 'BRL', 'monthly', 5, '2027-01-01', '2027-01-01', 'active')`,
      [source, destination],
    );
    for (const [nominal, period] of [['2027-01-05', '2027-01'], ['2027-02-05', '2027-02']]) {
      await ds.query(
        `INSERT INTO ${TRANSFER_OCCURRENCES} (schedule_id, nominal_date, period_key, effective_date, state) VALUES (?, ?, ?, ?, 'skipped')`,
        [scheduleId, nominal, period, nominal],
      );
    }

    return { scheduleId, source, transferId };
  }

  it('pages newest first and reads the source side of a pair, only of the owner', async () => {
    const { scheduleId, source, transferId } = await seed();

    const [rows, total] = await query.page(scheduleId, 1, 1);

    expect(rows.map(({ nominalDate }) => nominalDate)).toEqual(['2027-02-05']);
    expect(total).toBe(2);
    expect(await query.sourceAccounts(ALICE, [transferId])).toEqual(new Map([[transferId, { id: source, type: 'regular' }]]));
    expect(await query.sourceAccounts(BOB, [transferId])).toEqual(new Map());
    expect(await query.sourceAccounts(ALICE, [])).toEqual(new Map());
  });
});
