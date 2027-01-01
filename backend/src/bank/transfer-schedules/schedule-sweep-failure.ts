// The schedule row steps shared by the sweep's transactions, and the short transactions run
// after a schedule's main one rolled back (see
// `docs/agents/specs/recurring-transfers/execution.md`, *Retries*). Every function takes the
// manager of an open transaction, and every transaction locks the schedule row first.

import { In, type EntityManager } from 'typeorm';
import type { OwnerScope } from '../../core/owner/owner-context.js';
import { Account } from '../entities/account.entity.js';
import { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import type { Occurrence } from '../occurrence-generator.js';
import { periodKeyOf } from './schedule-recurrence.js';

/** What one call did with one schedule. */
export interface ScheduleSweepOutcome {
  /**
   * The occurrence row this call committed (`generated`, `suppressed` or `failed`),
   * `nothing_due` when it committed none, or `not_marked` when the schedule was left for a
   * later call.
   */
  result: 'generated' | 'suppressed' | 'failed' | 'nothing_due' | 'not_marked';
  /** Whether this call marked the schedule as swept today. */
  marked: boolean;
  /** The owner of the committed occurrence row, or `null` when none was committed. */
  owner: OwnerScope | null;
}

/** What the main transaction saw under its schedule lock, to tell whether it was written since. */
export interface SeenSchedule {
  /** Every column of the schedule. */
  fingerprint: string;
  /** The ids of the recent occurrence rows. */
  rowIds: number[];
}

/** The fields an outcome writes on the occurrence row of a period. */
export type OccurrenceOutcomeFields = Pick<
  TransferOccurrence,
  'nominalDate' | 'effectiveDate' | 'state' | 'reason' | 'transferId'
> & Partial<Pick<TransferOccurrence, 'attemptCount' | 'failedOn'>>;

/**
 * @param {boolean} marked - Whether the schedule was marked by this call.
 * @returns {ScheduleSweepOutcome} The outcome of a call that committed no occurrence row.
 */
export function nothingRecorded(marked: boolean): ScheduleSweepOutcome {
  return { result: marked ? 'nothing_due' : 'not_marked', marked, owner: null };
}

/**
 * @param {Pick<Account, 'userId' | 'organizationId'> | null} account - A source account.
 * @returns {OwnerScope | null} Its owner, or `null` without an account.
 */
export function ownerScopeOf(account: Pick<Account, 'userId' | 'organizationId'> | null): OwnerScope | null {
  if (!account) {
    return null;
  }

  return account.organizationId === null
    ? { kind: 'user', userId: account.userId as number }
    : { kind: 'organization', organizationId: account.organizationId };
}

/**
 * @param {EntityManager} manager - The transaction's manager.
 * @param {number} id - The schedule id.
 * @returns {Promise<TransferSchedule | null>} The schedule, locked `FOR UPDATE`; `null` when gone.
 */
export async function lockSweptSchedule(manager: EntityManager, id: number): Promise<TransferSchedule | null> {
  return manager.getRepository(TransferSchedule).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
}

/**
 * @param {TransferSchedule} schedule - The locked schedule.
 * @param {TransferOccurrence[]} rows - Its recent occurrence rows.
 * @returns {SeenSchedule} What to compare against in a later transaction.
 */
export function seenSchedule(schedule: TransferSchedule, rows: TransferOccurrence[]): SeenSchedule {
  return { fingerprint: fingerprintOf(schedule), rowIds: rows.map((row) => row.id) };
}

// `updated_at` holds whole seconds only, so every column is compared.
function fingerprintOf(schedule: TransferSchedule): string {
  return JSON.stringify(schedule, (_key, value: unknown) => (typeof value === 'bigint' ? String(value) : value));
}

// An unskip may change no schedule column (a mark already clear, within the same second), but it
// removes a row.
async function writtenSince(
  manager: EntityManager,
  schedule: TransferSchedule,
  { fingerprint, rowIds }: SeenSchedule,
): Promise<boolean> {
  if (fingerprintOf(schedule) !== fingerprint) {
    return true;
  }

  const rows = await manager.getRepository(TransferOccurrence).find({ where: { id: In(rowIds) } });

  return rowIds.some((rowId) => !rows.some((row) => row.id === rowId));
}

/**
 * @param {EntityManager} manager - The transaction's manager, holding the schedule lock.
 * @param {number} id - The schedule id.
 * @param {string} today - Today (UTC).
 * @returns {Promise<void>}
 */
export async function markSwept(manager: EntityManager, id: number, today: string): Promise<void> {
  await manager.getRepository(TransferSchedule).update({ id }, { lastSweptOn: today });
}

/**
 * @param {TransferSchedule | null} schedule - The locked schedule.
 * @param {string} today - Today (UTC).
 * @returns {boolean} Whether it still waits for today's sweep.
 */
export function awaitsSweep(schedule: TransferSchedule | null, today: string): schedule is TransferSchedule {
  return schedule !== null && schedule.status === 'active' && schedule.lastSweptOn !== today;
}

/**
 * Inserts the period's row, or overwrites the `failed` one it holds; the overwritten row keeps
 * the `attemptCount` and `failedOn` the fields do not set.
 * @param {EntityManager} manager - The transaction's manager, holding the schedule lock.
 * @param {TransferSchedule} schedule - The locked schedule.
 * @param {TransferOccurrence | null} row - The period's row, if any.
 * @param {OccurrenceOutcomeFields} fields - The outcome.
 * @returns {Promise<void>}
 */
export async function saveOccurrence(
  manager: EntityManager,
  schedule: TransferSchedule,
  row: TransferOccurrence | null,
  fields: OccurrenceOutcomeFields,
): Promise<void> {
  const rows = manager.getRepository(TransferOccurrence);
  const periodKey = periodKeyOf(schedule.frequency, fields.nominalDate);

  await rows.save(row
    ? Object.assign(row, fields)
    : rows.create({ scheduleId: schedule.id, periodKey, attemptCount: 0, failedOn: null, ...fields }));
}

/**
 * The transaction after a duplicate key: the period was already recorded, so only the mark,
 * unless the schedule was written since.
 * @param {EntityManager} manager - A new transaction's manager.
 * @param {number} id - The schedule id.
 * @param {string} today - Today (UTC).
 * @param {SeenSchedule} seen - What the rolled back transaction saw.
 * @returns {Promise<ScheduleSweepOutcome>} The outcome; nothing is counted but the mark.
 */
export async function markOnly(
  manager: EntityManager,
  id: number,
  today: string,
  seen: SeenSchedule,
): Promise<ScheduleSweepOutcome> {
  const schedule = await lockSweptSchedule(manager, id);

  if (!awaitsSweep(schedule, today) || await writtenSince(manager, schedule, seen)) {
    return nothingRecorded(false);
  }

  await markSwept(manager, id, today);

  return nothingRecorded(true);
}

/**
 * The transaction after an unexpected error: unless the period now holds a non-`failed` row, it
 * is upserted as `failed` with one more attempt (one a day at most), and the schedule is marked
 * unless it was written since, so a mark an edit cleared stays cleared.
 * @param {EntityManager} manager - A new transaction's manager.
 * @param {number} id - The schedule id.
 * @param {Occurrence} occurrence - The occurrence whose write failed.
 * @param {string} today - Today (UTC).
 * @param {SeenSchedule} seen - What the rolled back transaction saw.
 * @returns {Promise<ScheduleSweepOutcome>} The outcome.
 */
export async function recordFailure(
  manager: EntityManager,
  id: number,
  { nominal, effective }: Occurrence,
  today: string,
  seen: SeenSchedule,
): Promise<ScheduleSweepOutcome> {
  const schedule = await lockSweptSchedule(manager, id);

  if (!schedule) {
    return nothingRecorded(false);
  }

  const periodKey = periodKeyOf(schedule.frequency, nominal);
  const row = await manager.getRepository(TransferOccurrence).findOneBy({ scheduleId: id, periodKey });
  const marked = schedule.lastSweptOn !== today && !await writtenSince(manager, schedule, seen);

  if (marked) {
    await markSwept(manager, id, today);
  }

  if (row && (row.state !== 'failed' || row.failedOn === today)) {
    return nothingRecorded(marked);
  }

  await saveOccurrence(manager, schedule, row, {
    nominalDate: nominal,
    effectiveDate: effective,
    state: 'failed',
    reason: 'write_failed',
    transferId: null,
    attemptCount: (row?.attemptCount ?? 0) + 1,
    failedOn: today,
  });
  const source = await manager.getRepository(Account).findOne({ where: { id: schedule.sourceAccountId } });

  return { result: 'failed', marked, owner: ownerScopeOf(source) };
}
