import type { QueryRunner } from 'typeorm';
import { sweepDatabase, type SweepDatabase } from '../../support/bank/transfer-schedules/sweep-database.js';
import { dueDate, today } from '../../support/bank/transfer-schedules/sweep-due.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const ALICE = { kind: 'user', userId: 1 } as const;
const ROUNDS = 5;
const settle = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('transfer schedule sweep concurrency (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let db: SweepDatabase;

  beforeEach(() => {
    db = sweepDatabase(dataSource());
  });

  // A transaction standing in for a concurrent writer, holding its locks until committed.
  const holding = async (sql: string, params: unknown[]): Promise<QueryRunner> => {
    const runner = db.ds.createQueryRunner();
    await runner.startTransaction();
    await runner.query(sql, params);

    return runner;
  };
  const commit = async (runner: QueryRunner): Promise<void> => {
    await runner.commitTransaction();
    await runner.release();
  };
  // Each generated row has exactly one pair, and there is no other pair.
  const assertPaired = async (): Promise<number> => {
    const generated = (await db.rows()).filter(({ state }) => state === 'generated').length;
    const [transfers, transactions] = await db.ledger();
    expect([transfers, transactions]).toEqual([generated, generated * 2]);

    return generated;
  };

  it('makes one pair of two concurrent sweeps', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      await db.seed();

      const [first, second] = await Promise.all([db.sweep(), db.sweep()]);

      expect(first.generated + second.generated).toBe(1);
      expect(first.processed + second.processed).toBe(1);
      expect(first.failed + second.failed).toBe(0);
      expect(await assertPaired()).toBe(round + 1);
    }

    expect(db.logger.error).not.toHaveBeenCalled();
  });

  it.each<[string, (id: number) => Promise<unknown>]>([
    ['an edit', (id) => db.lifecycle.update(ALICE, id, { amount: '200.00' })],
    ['a pause', (id) => db.lifecycle.pause(ALICE, id)],
    ['a skip', (id) => db.skips.skip(ALICE, id, dueDate())],
    ['a delete', (id) => db.lifecycle.delete(ALICE, id)],
  ])('stays consistent against %s', async (_label, write) => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const { schedule } = await db.seed();
      const run = [() => db.sweep(), () => write(schedule.id)];
      const [first, second] = round % 2 === 0 ? run : [...run].reverse();

      const results = await Promise.allSettled([first!(), second!()]);

      // A skip of a period the sweep already recorded is the only refusal.
      for (const result of results) {
        if (result.status === 'rejected') expect(result.reason).toMatchObject({ status: 409 });
      }

      const [transfers, transactions] = await db.ledger();
      expect(transactions).toBe(transfers * 2);
      expect((await db.rows()).filter((row) => row.scheduleId === schedule.id).length).toBeLessThanOrEqual(1);
    }

    expect(db.logger.error).not.toHaveBeenCalled();
  });

  it.each([
    ['a pause', 'UPDATE bank_transfer_schedules SET status = \'paused\' WHERE id = ?'],
    ['a delete', 'DELETE FROM bank_transfer_schedules WHERE id = ?'],
  ])('writes nothing after waiting for %s to commit', async (_label, sql) => {
    const { schedule } = await db.seed();
    const runner = await holding(sql, [schedule.id]);

    const swept = db.sweep();
    await settle();
    await commit(runner);

    await expect(swept).resolves.toMatchObject({ processed: 0, generated: 0 });
    expect(await db.ledger()).toEqual([0, 0, 0]);
  });

  it('writes the edited amount after waiting for an edit to commit', async () => {
    const { schedule } = await db.seed();
    const runner = await holding('UPDATE bank_transfer_schedules SET amount = 999 WHERE id = ?', [schedule.id]);

    const swept = db.sweep();
    await settle();
    await commit(runner);

    await expect(swept).resolves.toMatchObject({ generated: 1 });
    expect((await db.transactions.find({ order: { amount: 'ASC' } })).map(({ amount }) => amount)).toEqual([-999n, 999n]);
  });

  it('sees an archive that commits first, and lets a later one apply after the pair', async () => {
    const first = await db.seed();
    const runner = await holding('UPDATE bank_accounts SET archived_at = NOW() WHERE id = ?', [first.destination]);

    const swept = db.sweep();
    await settle();
    await commit(runner);

    await expect(swept).resolves.toMatchObject({ suppressed: 1, generated: 0 });
    expect(await db.ledger()).toEqual([0, 0, 1]);

    const second = await db.seed();
    await expect(db.sweep()).resolves.toMatchObject({ generated: 1 });
    await db.accounts.update({ id: second.destination }, { archivedAt: new Date() });
    expect(await db.ledger()).toEqual([1, 2, 2]);
  });

  it.each<[string, (id: number) => Promise<unknown>, string | null]>([
    ['leaves unmarked a schedule edited', (id) => db.lifecycle.update(ALICE, id, { amount: '200.00' }), null],
    ['marks a schedule not written', async () => undefined, today()],
  ])('after a failed write, %s before the failure is recorded', async (_label, write, mark) => {
    const { schedule } = await db.seed({ lastSweptOn: '2000-01-01' });
    const manager = db.ds.manager;
    const transaction = manager.transaction.bind(manager) as (work: unknown) => Promise<unknown>;
    // The write lands after the main transaction rolled back, before the recovery one.
    const spy = jest.spyOn(manager, 'transaction').mockImplementationOnce((async (work: unknown) => {
      try {
        return await transaction(work);
      } catch (error) {
        spy.mockRestore();
        await write(schedule.id);
        throw error;
      }
    }) as never);
    const pair = jest.spyOn(db.transferWriter, 'writePair').mockRejectedValueOnce(new Error('boom'));

    const counts = await db.sweep();
    pair.mockRestore();

    expect(counts).toMatchObject({ failed: 1, processed: mark ? 1 : 0 });
    expect((await db.scheduleOf(schedule.id)).lastSweptOn).toBe(mark);
    expect((await db.rows()).map(({ state }) => state)).toEqual(['failed']);
  });

  it('locks the accounts in ascending id order, as manual transfers do', async () => {
    const pair = await db.seedPair();
    // The source has the higher id, so a source-first lock order would take it before waiting.
    const reversed = { source: pair.destination, destination: pair.source };
    await db.seedSchedule(reversed);
    const runner = await holding('SELECT id FROM bank_accounts WHERE id = ? FOR UPDATE', [pair.source]);

    const swept = db.sweep();
    await settle();
    await runner.query('SELECT id FROM bank_accounts WHERE id = ? FOR UPDATE NOWAIT', [pair.destination]);
    await commit(runner);

    await expect(swept).resolves.toMatchObject({ generated: 1 });
  });

  it('runs beside opposite manual transfers without a deadlock', async () => {
    const pair = await db.seedPair();
    const [source, destination] = await Promise.all(
      [pair.source, pair.destination].map((id) => db.accounts.findOneByOrFail({ id })),
    );
    const owner = { kind: 'user', userId: 1 } as const;
    const manual = (from: typeof source, to: typeof source) =>
      db.transferWriter.create(owner, from!, to!, { destinationId: to!.id, amount: 100n, date: today(), description: null, notes: null });
    for (let round = 0; round < ROUNDS; round += 1) await db.seedSchedule(pair);

    const [counts] = await Promise.all([db.sweep(), manual(source, destination), manual(destination, source)]);

    expect(counts).toMatchObject({ generated: ROUNDS, failed: 0 });
    expect(await db.transfers.count()).toBe(ROUNDS + 2);
    expect(db.logger.error).not.toHaveBeenCalled();
  });
});
