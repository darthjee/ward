import { addDays } from '../../../src/bank/occurrence-generator.js';
import { TransferWriter } from '../../../src/bank/transfers/transfer.writer.js';
import { sweepDatabase, type SweepDatabase } from '../../support/bank/transfer-schedules/sweep-database.js';
import { dueDate, today } from '../../support/bank/transfer-schedules/sweep-due.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const ONE = { processed: 1, generated: 0, suppressed: 0, failed: 0, has_more: false };

describe('transfer schedule sweep (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let db: SweepDatabase;

  beforeEach(() => {
    db = sweepDatabase(dataSource());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Writes the pair, then fails before the occurrence row is written.
  const failAfterPair = (when: (amount: bigint) => boolean = () => true) => {
    const write = TransferWriter.prototype.writePair;

    return jest.spyOn(db.transferWriter, 'writePair').mockImplementation(async (manager, accounts, input) => {
      const response = await write.call(db.transferWriter, manager, accounts, input);

      if (when(input.amount)) throw new Error('write failed');

      return response;
    });
  };
  const nextDay = (id: number) => db.occurrences.update({ scheduleId: id }, { failedOn: addDays(today(), -1) });

  it('writes one transfer, two mirrored rows and one occurrence, once', async () => {
    const { source, destination, schedule } = await db.seed({ description: 'Savings plan', notes: 'monthly' });

    await expect(db.sweep()).resolves.toEqual({ ...ONE, generated: 1 });

    const legs = await db.transactions.find({ order: { amount: 'ASC' } });
    expect(await db.ledger()).toEqual([1, 2, 1]);
    expect(legs.map(({ accountId, amount, date, description, notes }) => ({ accountId, amount, date, description, notes })))
      .toEqual([
        { accountId: source, amount: -15000n, date: dueDate(), description: 'Savings plan', notes: 'monthly' },
        { accountId: destination, amount: 15000n, date: dueDate(), description: 'Savings plan', notes: 'monthly' },
      ]);
    expect(await db.rows()).toMatchObject([{ state: 'generated', nominalDate: dueDate(), transferId: legs[0]?.transferId }]);
    expect((await db.scheduleOf(schedule.id)).lastSweptOn).toBe(today());

    await expect(db.sweep()).resolves.toEqual({ ...ONE, processed: 0 });
    await db.unmark(schedule.id);
    await expect(db.sweep()).resolves.toEqual(ONE);
    expect(await db.ledger()).toEqual([1, 2, 1]);
  });

  it('labels the rows with the account names and reports personal and organization owners', async () => {
    await db.seed();
    await db.seed({}, { organizationId: 4 });

    const { counts, owners } = await db.service().sweep();

    expect(counts).toEqual({ ...ONE, processed: 2, generated: 2 });
    expect(owners).toEqual([{ kind: 'user', userId: 1 }, { kind: 'organization', organizationId: 4 }]);
    expect((await db.transactions.find()).every(({ description }) => /^Transfer (to|from) /.test(description))).toBe(true);
  });

  it('consumes the occurrence of an archived account, also after it is unarchived', async () => {
    const { destination, schedule } = await db.seed();
    await db.accounts.update({ id: destination }, { archivedAt: new Date() });

    await expect(db.sweep()).resolves.toEqual({ ...ONE, suppressed: 1 });
    await db.accounts.update({ id: destination }, { archivedAt: null });
    await db.unmark(schedule.id);

    await expect(db.sweep()).resolves.toEqual(ONE);
    expect(await db.ledger()).toEqual([0, 0, 1]);
    expect(await db.rows()).toMatchObject([{ state: 'suppressed', reason: 'account_archived', transferId: null }]);
  });

  it('saves neither pair nor occurrence on a failure between them, then records the failure', async () => {
    const { schedule } = await db.seed();
    failAfterPair();

    await expect(db.sweep()).resolves.toEqual({ ...ONE, failed: 1 });

    expect(await db.ledger()).toEqual([0, 0, 1]);
    expect(await db.rows()).toMatchObject([
      { state: 'failed', reason: 'write_failed', attemptCount: 1, failedOn: today(), transferId: null },
    ]);
    expect((await db.scheduleOf(schedule.id)).lastSweptOn).toBe(today());
  });

  it('retries only on a later day, three attempts in all', async () => {
    const { schedule } = await db.seed();
    const write = failAfterPair();
    const again = async () => {
      await db.unmark(schedule.id);
      return db.sweep();
    };

    await expect(db.sweep()).resolves.toMatchObject({ failed: 1 });
    await expect(again()).resolves.toMatchObject({ failed: 0 });

    for (const failed of [1, 1, 0]) {
      await nextDay(schedule.id);
      await expect(again()).resolves.toMatchObject({ failed });
    }

    expect(write).toHaveBeenCalledTimes(3);
    expect(await db.rows()).toMatchObject([{ state: 'failed', attemptCount: 3 }]);
  });

  it('turns a failed row into generated on a later day, keeping its attempts', async () => {
    const { schedule } = await db.seed();
    const write = failAfterPair();
    await db.sweep();
    write.mockRestore();
    await nextDay(schedule.id);
    await db.unmark(schedule.id);

    await expect(db.sweep()).resolves.toMatchObject({ generated: 1 });

    expect(await db.ledger()).toEqual([1, 2, 1]);
    expect(await db.rows()).toMatchObject([{ state: 'generated', reason: null, attemptCount: 1 }]);
  });

  // A failed row of the due period, recorded before a due-day edit.
  const seedMovedFailure = async () => {
    const { schedule } = await db.seed();
    const old = `${dueDate().slice(0, 7)}-${dueDate().endsWith('-01') ? '02' : '01'}`;
    await db.occurrences.save(db.occurrences.create({
      scheduleId: schedule.id, nominalDate: old, periodKey: old.slice(0, 7), effectiveDate: old, state: 'failed',
      reason: 'write_failed', attemptCount: 2, failedOn: addDays(today(), -1), transferId: null,
    }));

    return schedule;
  };

  it('gives a retried failed row the new dates after a due-day edit', async () => {
    await seedMovedFailure();

    await expect(db.sweep()).resolves.toMatchObject({ generated: 1 });

    expect(await db.rows()).toMatchObject([
      { state: 'generated', nominalDate: dueDate(), effectiveDate: dueDate(), attemptCount: 2 },
    ]);
  });

  it('gives a skipped failed row the new dates after a due-day edit', async () => {
    const schedule = await seedMovedFailure();

    await db.skips.skip({ kind: 'user', userId: 1 }, schedule.id, dueDate());

    expect(await db.rows()).toMatchObject([{ state: 'skipped', nominalDate: dueDate(), attemptCount: 2, reason: null }]);
    await expect(db.sweep()).resolves.toEqual(ONE);
    expect(await db.ledger()).toEqual([0, 0, 1]);
  });

  it('records no attempt for the victim of a deadlock and leaves it unmarked', async () => {
    const { destination, schedule } = await db.seed();
    const runner = db.ds.createQueryRunner();
    await runner.startTransaction();
    // Enough changed rows that MySQL picks the sweep, not this transaction, as the victim.
    for (let index = 0; index < 20; index += 1) await runner.query('INSERT INTO bank_transfers () VALUES ()');
    await runner.query('SELECT id FROM bank_accounts WHERE id = ? FOR UPDATE', [destination]);

    const swept = db.sweep();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await runner.query('SELECT id FROM bank_transfer_schedules WHERE id = ? FOR UPDATE', [schedule.id]);
    await runner.rollbackTransaction();
    await runner.release();

    await expect(swept).resolves.toEqual({ ...ONE, processed: 0, has_more: true });
    expect(await db.ledger()).toEqual([0, 0, 0]);
    expect((await db.scheduleOf(schedule.id)).lastSweptOn).toBeNull();
    expect(db.logger.error).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ errorCode: 'schedule_locked' }));
  });

  it('does not let one schedule\'s error stop the others', async () => {
    await db.seed({ amount: 100n });
    await db.seed({ amount: 200n });
    await db.seed({ amount: 300n });
    failAfterPair((amount) => amount === 200n);

    await expect(db.sweep()).resolves.toEqual({ ...ONE, processed: 3, generated: 2, failed: 1 });

    expect(await db.ledger()).toEqual([2, 4, 3]);
  });

  it('takes 100 schedules a call, never-swept and oldest first', async () => {
    const pair = await db.seedPair();
    const ids: number[] = [];
    for (let index = 0; index < 105; index += 1) {
      const lastSweptOn = index < 5 ? addDays(today(), -1) : null;
      ids.push((await db.seedSchedule(pair, { lastSweptOn })).id);
    }

    await expect(db.sweep()).resolves.toEqual({ ...ONE, processed: 100, generated: 100, has_more: true });
    expect(await db.schedules.countBy({ lastSweptOn: today() })).toBe(100);
    expect((await db.scheduleOf(ids[0]!)).lastSweptOn).toBe(addDays(today(), -1));

    await expect(db.sweep()).resolves.toEqual({ ...ONE, processed: 5, generated: 5 });
  });

  it('stops starting schedules after 60 seconds, reporting the rest', async () => {
    for (let index = 0; index < 3; index += 1) await db.seed();
    let now = Date.now();
    const clock = () => {
      const instant = new Date(now);
      now += 40_000;
      return instant;
    };

    const { counts } = await db.service(clock).sweep();

    expect(counts).toEqual({ ...ONE, generated: 1, has_more: true });
    expect(await db.ledger()).toEqual([1, 2, 1]);
  });
});
