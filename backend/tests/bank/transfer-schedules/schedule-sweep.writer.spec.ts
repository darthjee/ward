import { TransferOccurrence } from '../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../../../src/bank/entities/transfer-schedule.entity.js';
import { ScheduleSweepWriter } from '../../../src/bank/transfer-schedules/schedule-sweep.writer.js';
import type { LoggerService } from '../../../src/core/logging/logger.service.js';
import { buildAccount } from '../../support/bank/account.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';
import { fakeSweepDatabase, type Failures, type FakeDatabaseOptions } from '../../support/bank/transfer-schedules/fake-sweep-database.js';

// 2026-03-05 is a Thursday.
const TODAY = '2026-03-05';
const OWNER = { kind: 'user', userId: 7 };

const schedule = (fields: Partial<TransferSchedule> = {}): TransferSchedule => Object.assign(new TransferSchedule(), {
  id: 1, sourceAccountId: 9, destinationAccountId: 3, amount: 15000n, currency: 'BRL', description: 'Savings plan',
  notes: null, frequency: 'monthly', dueDay: 5, dueMonth: null, startsOn: '2026-01-01', endsOn: null,
  eligibleFrom: '2026-01-01', status: 'active', lastSweptOn: null, ...fields,
});

const failedRow = (fields: Partial<TransferOccurrence> = {}) => Object.assign(new TransferOccurrence(), {
  id: 50, scheduleId: 1, periodKey: '2026-03', nominalDate: '2026-03-03', effectiveDate: '2026-03-03', state: 'failed',
  reason: 'write_failed', attemptCount: 1, failedOn: '2026-03-04', transferId: null, ...fields,
});

function build(options: Partial<FakeDatabaseOptions> = {}) {
  const database = fakeSweepDatabase({ schedule: schedule(), ...options });
  const logger = { error: jest.fn() };
  const writePair = jest.fn(async () => {
    database.failures.write?.();
    return { transfer: { id: 900 } };
  });
  const writer = new ScheduleSweepWriter(
    { manager: { transaction: database.transaction } } as never,
    { writePair } as never,
    logger as unknown as LoggerService,
  );

  return { ...database, logger, writePair, run: () => writer.sweep(1, TODAY) };
}

const raise = (error: Error) => () => {
  throw error;
};

describe('ScheduleSweepWriter', () => {
  it('writes the pair, the generated row and the mark', async () => {
    const { run, writePair, state } = build();

    await expect(run()).resolves.toEqual({ result: 'generated', marked: true, owner: OWNER });
    expect(writePair).toHaveBeenCalledWith(
      expect.anything(),
      { source: expect.objectContaining({ id: 9 }), destination: expect.objectContaining({ id: 3 }) },
      { amount: 15000n, date: TODAY, description: 'Savings plan', notes: null },
    );
    expect(state.rows).toEqual([expect.objectContaining({
      scheduleId: 1, periodKey: '2026-03', nominalDate: TODAY, effectiveDate: TODAY, state: 'generated', reason: null,
      transferId: 900, attemptCount: 0, failedOn: null,
    })]);
    expect(state.schedule?.lastSweptOn).toBe(TODAY);
  });

  it('locks the schedule first, then the accounts in ascending id order', async () => {
    const { run, locks } = build();

    await run();

    expect(locks).toEqual(['schedule:1', 'account:3', 'account:9']);
  });

  it('dates the pair on the effective date', async () => {
    // 2026-02-28 is a Saturday, so the pair is dated Monday 2026-03-02.
    const { run, writePair } = build({ schedule: schedule({ dueDay: 28 }) });

    await run();

    expect(writePair).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ date: '2026-03-02' }));
  });

  it('records the organization owner', async () => {
    const owned = { userId: null, organizationId: 4 };
    const { run } = build({ accounts: [buildAccount({ id: 9, ...owned }), buildAccount({ id: 3, ...owned })] });

    await expect(run()).resolves.toMatchObject({ owner: { kind: 'organization', organizationId: 4 } });
  });

  it.each([
    ['gone', null],
    ['not active', schedule({ status: 'paused' })],
    ['already swept today', schedule({ lastSweptOn: TODAY })],
  ])('does nothing with a schedule that is %s', async (_label, value) => {
    const { run, state, writePair } = build({ schedule: value });

    await expect(run()).resolves.toEqual({ result: 'not_marked', marked: false, owner: null });
    expect(writePair).not.toHaveBeenCalled();
    expect(state.rows).toEqual([]);
  });

  it.each([
    ['nothing due', { schedule: schedule({ dueDay: 20 }) }],
    ['a final row', { rows: [failedRow({ state: 'skipped' })] }],
    ['a failed row of today', { rows: [failedRow({ failedOn: TODAY })] }],
    ['no attempts left', { rows: [failedRow({ attemptCount: 3 })] }],
  ])('only marks the schedule with %s', async (_label, options) => {
    const { run, state, writePair } = build(options);

    await expect(run()).resolves.toEqual({ result: 'nothing_due', marked: true, owner: null });
    expect(writePair).not.toHaveBeenCalled();
    expect(state.schedule?.lastSweptOn).toBe(TODAY);
  });

  it.each([
    ['account_archived', [buildAccount({ id: 9 }), buildAccount({ id: 3, archivedAt: new Date() })]],
    ['account_unavailable', [buildAccount({ id: 9 }), buildAccount({ id: 3, userId: 8 })]],
    ['currency_mismatch', [buildAccount({ id: 9 }), buildAccount({ id: 3, currency: 'USD' })]],
  ])('records a suppressed row: %s', async (reason, accounts) => {
    const { run, state, writePair } = build({ accounts });

    await expect(run()).resolves.toEqual({ result: 'suppressed', marked: true, owner: OWNER });
    expect(writePair).not.toHaveBeenCalled();
    expect(state.rows).toEqual([expect.objectContaining({ state: 'suppressed', reason, transferId: null })]);
  });

  it('turns a failed row into generated with the current dates, keeping its attempts', async () => {
    const { run, state, locks } = build({ rows: [failedRow({ attemptCount: 2 })] });

    await run();

    expect(locks).toContain('occurrence:50');
    expect(state.rows).toEqual([expect.objectContaining({
      id: 50, nominalDate: TODAY, effectiveDate: TODAY, state: 'generated', reason: null, attemptCount: 2, transferId: 900,
    })]);
  });

  it('records a failed row in a second transaction after an unexpected error', async () => {
    const { run, state, logger, failures } = build();
    failures.write = raise(new Error('Savings plan 150.00'));

    await expect(run()).resolves.toEqual({ result: 'failed', marked: true, owner: OWNER });
    expect(state.rows).toEqual([expect.objectContaining({
      nominalDate: TODAY, state: 'failed', reason: 'write_failed', attemptCount: 1, failedOn: TODAY, transferId: null,
    })]);
    expect(state.schedule?.lastSweptOn).toBe(TODAY);
    expect(logger.error.mock.calls).toEqual([[
      'transfer sweep failed for schedule',
      { context: 'ScheduleSweepWriter', scheduleId: 1, errorCode: 'schedule_sweep_failed' },
    ]]);
  });

  it('adds an attempt to a failed row of an earlier day, with the new dates', async () => {
    const { run, state, failures } = build({ rows: [failedRow()] });
    failures.write = raise(new Error('boom'));

    await run();

    expect(state.rows).toEqual([expect.objectContaining({ id: 50, nominalDate: TODAY, attemptCount: 2, failedOn: TODAY })]);
  });

  it.each([
    ['another sweep already failed today', failedRow({ failedOn: TODAY })],
    ['the period was closed meanwhile', failedRow({ state: 'skipped' })],
  ])('only marks in the failure transaction when %s', async (_label, row) => {
    const { run, state, failures } = build();
    failures.write = () => {
      // Committed by another writer after the rollback.
      failures.afterRollback = () => state.rows.push(row);
      throw new Error('boom');
    };

    await expect(run()).resolves.toEqual({ result: 'nothing_due', marked: true, owner: null });
    expect(state.rows).toEqual([row]);
  });

  // Commits a write between the rollback and the recovery transaction.
  const interleave = (failures: Failures, error: Error, write: () => void): void => {
    failures.write = () => {
      failures.afterRollback = write;
      throw error;
    };
  };

  it.each<[string, Partial<TransferSchedule>, Partial<TransferSchedule>]>([
    ['cleared the mark', { lastSweptOn: '2026-03-04' }, { lastSweptOn: null }],
    ['changed a field, the mark already clear', {}, { amount: 999n }],
    ['only touched updated_at', {}, { updatedAt: new Date('2026-03-05T10:00:01Z') }],
  ])('records the failure but does not mark when an edit %s', async (_label, before, edit) => {
    const { run, state, failures } = build({ schedule: schedule(before) });
    interleave(failures, new Error('boom'), () => Object.assign(state.schedule as TransferSchedule, edit));

    await expect(run()).resolves.toEqual({ result: 'failed', marked: false, owner: OWNER });
    expect(state.rows).toEqual([expect.objectContaining({ state: 'failed', failedOn: TODAY })]);
    expect(state.schedule?.lastSweptOn).toBeNull();
  });

  it('does not mark when an unskip removed a row without changing the schedule', async () => {
    const skipped = failedRow({ id: 49, periodKey: '2026-02', state: 'skipped' });
    const { run, state, failures } = build({ rows: [skipped] });
    interleave(failures, new Error('boom'), () => state.rows.splice(0));

    await expect(run()).resolves.toMatchObject({ result: 'failed', marked: false });
    expect(state.schedule?.lastSweptOn).toBeNull();
  });

  it('does not mark on a duplicate key when the schedule was written since', async () => {
    const { run, state, failures } = build();
    interleave(failures, mysqlError('ER_DUP_ENTRY'), () => Object.assign(state.schedule as TransferSchedule, { dueDay: 6 }));

    await expect(run()).resolves.toEqual({ result: 'not_marked', marked: false, owner: null });
    expect(state.schedule?.lastSweptOn).toBeNull();
  });

  it('records nothing when the schedule is gone by the failure transaction', async () => {
    const { run, state, failures } = build();
    failures.write = () => {
      failures.afterRollback = () => {
        state.schedule = null;
      };
      throw new Error('boom');
    };

    await expect(run()).resolves.toMatchObject({ result: 'not_marked', owner: null });
    expect(state.rows).toEqual([]);
  });

  it.each(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'])('records no attempt on %s', async (code) => {
    const { run, state, failures, logger } = build();
    failures.write = raise(mysqlError(code));

    await expect(run()).resolves.toEqual({ result: 'not_marked', marked: false, owner: null });
    expect(state.rows).toEqual([]);
    expect(state.schedule?.lastSweptOn).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ errorCode: 'schedule_locked' }));
  });

  it('only marks on a duplicate key', async () => {
    const { run, state, failures } = build();
    failures.write = raise(mysqlError('ER_DUP_ENTRY'));

    await expect(run()).resolves.toEqual({ result: 'nothing_due', marked: true, owner: null });
    expect(state.rows).toEqual([]);
    expect(state.schedule?.lastSweptOn).toBe(TODAY);
  });

  it.each([
    ['failure_not_recorded', new Error('still down')],
    ['schedule_locked', mysqlError('ER_LOCK_DEADLOCK')],
  ])('leaves the schedule unmarked when recording fails too (%s)', async (errorCode, error) => {
    const { run, state, failures, logger } = build();
    failures.write = () => {
      failures.afterRollback = raise(error);
      throw new Error('boom');
    };

    await expect(run()).resolves.toEqual({ result: 'not_marked', marked: false, owner: null });
    expect(state.schedule?.lastSweptOn).toBeNull();
    expect(logger.error).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ errorCode }));
  });

  it('records nothing for an error before the due occurrence is known', async () => {
    const { run, state, failures } = build();
    failures.read = raise(new Error('boom'));

    await expect(run()).resolves.toEqual({ result: 'not_marked', marked: false, owner: null });
    expect(state.rows).toEqual([]);
    expect(state.schedule?.lastSweptOn).toBeNull();
  });

  it('suppresses a schedule whose source account is gone, with no owner', async () => {
    const { run } = build({ accounts: [] });

    await expect(run()).resolves.toEqual({ result: 'suppressed', marked: true, owner: null });
  });
});
