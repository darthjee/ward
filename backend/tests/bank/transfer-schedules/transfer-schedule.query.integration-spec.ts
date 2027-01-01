import type { DataSource } from 'typeorm';
import { Account } from '../../../src/bank/entities/account.entity.js';
import { TransferOccurrence } from '../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../../../src/bank/entities/transfer-schedule.entity.js';
import { TransferSchedulePresenter } from '../../../src/bank/transfer-schedules/transfer-schedule.presenter.js';
import { TransferScheduleQuery } from '../../../src/bank/transfer-schedules/transfer-schedule.query.js';
import { TransferScheduleService } from '../../../src/bank/transfer-schedules/transfer-schedule.service.js';
import { insertAccount, TRANSFER_OCCURRENCES } from '../../support/database/integration/bank-seed.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;
const ORG = { kind: 'organization', organizationId: 5, role: 'owner' as never } as const;

describe('transfer schedules (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let ds: DataSource;
  let query: TransferScheduleQuery;
  let service: TransferScheduleService;

  beforeAll(() => {
    ds = dataSource();
    const schedules = ds.getRepository(TransferSchedule);
    query = new TransferScheduleQuery(schedules, ds.getRepository(TransferOccurrence), ds.getRepository(Account));
    service = new TransferScheduleService(schedules, query, new TransferSchedulePresenter(query));
  });

  async function create(owner: typeof ALICE | typeof ORG, name: string) {
    const holder = owner.kind === 'user' ? { userId: owner.userId } : { organizationId: owner.organizationId };

    return service.create(owner, {
      source_account_id: await insertAccount(ds, holder, `${name} source`),
      destination_account_id: await insertAccount(ds, holder, `${name} destination`),
      amount: '10.50',
      frequency: 'yearly',
      due_day: 5,
      due_month: 3,
      starts_on: '2027-01-01',
      ends_on: '2099-12-31',
    });
  }

  it('stores a schedule and reads it back with its dates as strings', async () => {
    const created = await create(ALICE, 'Rent');

    expect(created).toMatchObject({ amount: '10.50', starts_on: '2027-01-01', ends_on: '2099-12-31', due_month: 3, status: 'active' });
    expect(await service.find(ALICE, created.id)).toEqual(created);
  });

  it('scopes every read through the source account, sorting by status then id', async () => {
    const stopped = await create(ALICE, 'Stopped');
    const active = await create(ALICE, 'Active');
    const paused = await create(ALICE, 'Paused');
    const orgs = await create(ORG, 'Org');
    await ds.getRepository(TransferSchedule).update({ id: stopped.id }, { status: 'stopped' });
    await ds.getRepository(TransferSchedule).update({ id: paused.id }, { status: 'paused' });

    const [page, total] = await query.page(ALICE, 1, 2);

    expect(page.map(({ id }) => id)).toEqual([active.id, paused.id]);
    expect(total).toBe(3);
    expect(await query.countOpen(ALICE)).toBe(2);
    expect(await query.countOpen(ORG)).toBe(1);
    expect(await query.findOwned(ALICE, orgs.id)).toBeNull();
    expect(await query.findOwned(ORG, orgs.id)).toMatchObject({ id: orgs.id });
    await expect(ds.transaction((manager) => query.countOpen(ALICE, manager))).resolves.toBe(2);
  });

  it('reads occurrence rows from a date on', async () => {
    const { id } = await create(ALICE, 'Rows');
    for (const [nominal, period] of [['2020-03-05', '2020'], ['2027-03-05', '2027']]) {
      await ds.query(
        `INSERT INTO ${TRANSFER_OCCURRENCES} (schedule_id, nominal_date, period_key, effective_date, state) VALUES (?, ?, ?, ?, 'skipped')`,
        [id, nominal, period, nominal],
      );
    }

    expect(await query.periodRows([id], '2026-01-01')).toMatchObject([{ nominalDate: '2027-03-05', periodKey: '2027' }]);
    expect(await query.periodRows([], '2026-01-01')).toEqual([]);
  });
});
