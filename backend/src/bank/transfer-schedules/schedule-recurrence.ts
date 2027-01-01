// Pure recurrence rules of the transfer schedules (see
// `docs/agents/specs/recurring-transfers/recurrence.md`), on top of the date
// helpers of the bill occurrence generator. Dates are `YYYY-MM-DD` strings and
// `today` is the UTC date.

import type { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';
import type { TransferFrequency, TransferSchedule } from '../entities/transfer-schedule.entity.js';
import {
  addDays,
  isNominalOccurrence,
  occurrencesBetween,
  shiftWeekend,
  type BillSchedule,
  type Occurrence,
} from '../occurrence-generator.js';

/** How many days after its effective date an occurrence may still be generated. */
export const LATE_WINDOW_DAYS = 3;

/** How far ahead of today a nominal date may be skipped. */
export const SKIP_AHEAD_DAYS = 366;

/** Failed attempts after which a period is no longer retried. */
export const MAX_ATTEMPTS = 3;

// No occurrence is looked for past this date: the generator's string comparisons end at year 9999.
const LAST_SCANNED_DATE = '9998-12-31';
const LAST_SCANNED_MS = Date.parse(`${LAST_SCANNED_DATE}T00:00:00Z`);
const PERIOD_DAYS: Record<TransferFrequency, number> = { monthly: 31, yearly: 366 };
const DAY_MS = 24 * 60 * 60 * 1000;

/** The schedule fields the recurrence reads. */
export type RecurringFields = Pick<
  TransferSchedule,
  'frequency' | 'dueDay' | 'dueMonth' | 'startsOn' | 'endsOn' | 'eligibleFrom' | 'status'
>;

/** The occurrence row fields the recurrence reads. */
export type RecordedPeriod = Pick<TransferOccurrence, 'periodKey' | 'state' | 'attemptCount' | 'failedOn'>;

/**
 * @param {RecurringFields} schedule - The schedule.
 * @returns {string} The first nominal date it accepts: `max(starts_on, eligible_from)`.
 */
export function floorOf(schedule: RecurringFields): string {
  return schedule.startsOn > schedule.eligibleFrom ? schedule.startsOn : schedule.eligibleFrom;
}

/**
 * @param {RecurringFields} schedule - The schedule.
 * @returns {BillSchedule} The same recurrence, as the bill occurrence generator reads it.
 */
export function billScheduleOf(schedule: RecurringFields): BillSchedule {
  return {
    frequency: schedule.frequency,
    dueDay: schedule.dueDay,
    dueMonth: schedule.dueMonth,
    billsFrom: floorOf(schedule),
    showInCalendar: true,
    archived: false,
  };
}

/**
 * @param {TransferFrequency} frequency - The schedule's frequency.
 * @param {string} nominal - A nominal date.
 * @returns {string} Its period: `YYYY-MM` (monthly) or `YYYY` (yearly).
 */
export function periodKeyOf(frequency: TransferFrequency, nominal: string): string {
  return nominal.slice(0, frequency === 'yearly' ? 4 : 7);
}

/**
 * The next occurrence of an `active` schedule: the earliest one, not older than the late window,
 * whose period is free. A `failed` row with attempts left does not hold its period.
 * @param {RecurringFields} schedule - The schedule.
 * @param {RecordedPeriod[]} rows - Its occurrence rows.
 * @param {string} today - Today (UTC).
 * @returns {Occurrence | null} The occurrence; `null` when not `active` or past `ends_on`.
 */
export function nextOccurrence(schedule: RecurringFields, rows: RecordedPeriod[], today: string): Occurrence | null {
  if (schedule.status !== 'active') {
    return null;
  }

  const lateLimit = addDays(today, -LATE_WINDOW_DAYS);
  const floor = floorOf(schedule);
  const from = lateLimit > floor ? lateLimit : floor;

  if (from > LAST_SCANNED_DATE) {
    return null;
  }

  const held = new Set(rows.filter((row) => !hasAttemptsLeft(row)).map((row) => row.periodKey));

  return freeOccurrence(schedule, held, from, horizonFrom(schedule.frequency, from, held.size));
}

/**
 * The occurrence a sweep run today must handle: effective between `today - 3` and `today`, in a
 * free period. A `failed` row is retried only on a later day, with attempts left.
 * @param {RecurringFields} schedule - The schedule.
 * @param {RecordedPeriod[]} rows - Its occurrence rows.
 * @param {string} today - Today (UTC).
 * @returns {Occurrence | null} The due occurrence, if any.
 */
export function dueOccurrence(schedule: RecurringFields, rows: RecordedPeriod[], today: string): Occurrence | null {
  if (schedule.status !== 'active') {
    return null;
  }

  const retryable = (row: RecordedPeriod): boolean => hasAttemptsLeft(row) && (row.failedOn === null || row.failedOn < today);
  const held = new Set(rows.filter((row) => !retryable(row)).map((row) => row.periodKey));

  return freeOccurrence(schedule, held, addDays(today, -LATE_WINDOW_DAYS), today);
}

/**
 * The skip date rules (recorded rows aside): a nominal occurrence on or after the floor, not
 * after `ends_on`, effective on or after `today - 3` and at most 366 days ahead.
 * @param {RecurringFields} schedule - The schedule.
 * @param {string} nominal - The candidate nominal date, a real date.
 * @param {string} today - Today (UTC).
 * @returns {Occurrence | null} The occurrence, or `null` when the date cannot be skipped.
 */
export function skippableOccurrence(schedule: RecurringFields, nominal: string, today: string): Occurrence | null {
  const tooFar = nominal > addDays(today, SKIP_AHEAD_DAYS);

  if (tooFar || isPastEnd(schedule, nominal) || !isNominalOccurrence(billScheduleOf(schedule), nominal)) {
    return null;
  }

  const effective = shiftWeekend(nominal);

  return effective >= addDays(today, -LATE_WINDOW_DAYS) ? { nominal, effective } : null;
}

/**
 * @param {RecordedPeriod} row - An occurrence row.
 * @returns {boolean} Whether it is a `failed` row that may still be retried.
 */
function hasAttemptsLeft(row: RecordedPeriod): boolean {
  return row.state === 'failed' && row.attemptCount < MAX_ATTEMPTS;
}

/**
 * @param {RecurringFields} schedule - The schedule.
 * @param {string} nominal - A nominal date.
 * @returns {boolean} Whether it is after `ends_on`.
 */
function isPastEnd(schedule: RecurringFields, nominal: string): boolean {
  return schedule.endsOn !== null && nominal > schedule.endsOn;
}

/**
 * @param {TransferFrequency} frequency - The schedule's frequency.
 * @param {string} from - Where the scan starts.
 * @param {number} held - How many periods are closed.
 * @returns {string} A date far enough to hold one free period.
 */
function horizonFrom(frequency: TransferFrequency, from: string, held: number): string {
  const end = Date.parse(`${from}T00:00:00Z`) + (held + 2) * PERIOD_DAYS[frequency] * DAY_MS;

  return end < LAST_SCANNED_MS ? new Date(end).toISOString().slice(0, 10) : LAST_SCANNED_DATE;
}

/**
 * @param {RecurringFields} schedule - The schedule.
 * @param {Set<string>} held - The closed periods.
 * @param {string} from - First effective date.
 * @param {string} to - Last effective date.
 * @returns {Occurrence | null} The first occurrence in range, not past `ends_on`, in a free period.
 */
function freeOccurrence(schedule: RecurringFields, held: Set<string>, from: string, to: string): Occurrence | null {
  const found = occurrencesBetween(billScheduleOf(schedule), from, to)
    .find(({ nominal }) => !held.has(periodKeyOf(schedule.frequency, nominal)));

  return found && !isPastEnd(schedule, found.nominal) ? found : null;
}
