// Pure generator of the statement cycles of credit-card accounts (see
// `docs/agents/modules/bank/credit-card.md`). Dates are `YYYY-MM-DD` strings;
// no I/O and no date library.

import { addDays, clampDay, shiftWeekend, type BillSchedule, type Occurrence } from './occurrence-generator.js';

/** One card statement: its closing date and its nominal / effective due dates. */
export interface CardStatement extends Occurrence {
  closing: string;
}

/** An active card cycle: every field the generator needs is set. */
type CardCycle = { closingDay: number; dueDay: number; billsFrom: string };

// A nominal date up to two days before a range can shift into it, and its
// closing date can be in the month before the due date.
const SCAN_BACK_MONTHS = 2;
const MAX_SHIFT_DAYS = 2;

/**
 * @param {BillSchedule} schedule - The card's schedule.
 * @param {number | null} closingDay - The card's closing day.
 * @returns {CardCycle | null} The cycle, or `null` when the card produces no statements
 *   (unset `closingDay` / `dueDay` / `billsFrom`, hidden from the Calendar or archived).
 */
function cycleOf(schedule: BillSchedule, closingDay: number | null): CardCycle | null {
  const { dueDay, billsFrom, showInCalendar, archived } = schedule;

  if (closingDay === null || dueDay === null || billsFrom === null || !showInCalendar || archived) {
    return null;
  }

  return { closingDay, dueDay, billsFrom };
}

/**
 * @param {string} date - A `YYYY-MM-DD` date.
 * @returns {number} Its month as a running index (`year * 12 + month0`).
 */
function monthIndexOf(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}

/**
 * @param {number} index - A running month index.
 * @param {number} day - The requested day (1–31).
 * @returns {string} That month's date, the day clamped to the month's end.
 */
function dateIn(index: number, day: number): string {
  return clampDay(Math.floor(index / 12), (index % 12) + 1, day);
}

/**
 * The statement closing in a month: it is due on the first clamped `dueDay`
 * strictly after the closing date (the same month, or the next one).
 * @param {CardCycle} cycle - The card cycle.
 * @param {number} index - The closing month's running index.
 * @returns {CardStatement} The month's statement.
 */
function statementOf(cycle: CardCycle, index: number): CardStatement {
  const closing = dateIn(index, cycle.closingDay);
  const sameMonth = dateIn(index, cycle.dueDay);
  const nominal = sameMonth > closing ? sameMonth : dateIn(index + 1, cycle.dueDay);

  return { closing, nominal, effective: shiftWeekend(nominal) };
}

/**
 * The statements whose **effective** due date is in `[from, to]`, ascending.
 * Only closed statements (`closing < today`) closing on or after `billsFrom`
 * are generated. Two periods clamped to the same due date yield one statement:
 * the later closing wins (its cumulative balance includes the earlier one).
 * @param {BillSchedule} schedule - The card's schedule.
 * @param {number | null} closingDay - The card's closing day.
 * @param {string} from - First effective date (inclusive).
 * @param {string} to - Last effective date (inclusive).
 * @param {string} today - Today (UTC), `YYYY-MM-DD`.
 * @returns {CardStatement[]} The statements; none without an active cycle.
 */
export function cardStatementsBetween(
  schedule: BillSchedule,
  closingDay: number | null,
  from: string,
  to: string,
  today: string,
): CardStatement[] {
  const cycle = cycleOf(schedule, closingDay);

  if (cycle === null || from > to) {
    return [];
  }

  const scanFrom = addDays(from, -MAX_SHIFT_DAYS);
  const start = scanFrom > cycle.billsFrom ? scanFrom : cycle.billsFrom;
  const byDueDate = new Map<string, CardStatement>();
  let index = monthIndexOf(start) - SCAN_BACK_MONTHS;
  let statement = statementOf(cycle, index);

  while (statement.closing < today && statement.closing < to) {
    if (statement.closing >= cycle.billsFrom) {
      byDueDate.set(statement.nominal, statement);
    }

    index += 1;
    statement = statementOf(cycle, index);
  }

  return [...byDueDate.values()].filter(({ effective }) => effective >= from && effective <= to);
}

/**
 * The statement of the current cycle due on `date`. It has no "closed"
 * condition: callers apply their own. When two periods share the due date, the
 * latest one already closed before `today` is preferred (the one the Calendar
 * shows), otherwise the later closing wins.
 * @param {BillSchedule} schedule - The card's schedule.
 * @param {number | null} closingDay - The card's closing day.
 * @param {string} date - A candidate nominal due date (`YYYY-MM-DD`).
 * @param {string} [today] - Today (UTC), to prefer a closed period.
 * @returns {CardStatement | null} The statement, or `null` when `date` is not a due date of the cycle.
 */
export function cardStatementOn(
  schedule: BillSchedule,
  closingDay: number | null,
  date: string,
  today?: string,
): CardStatement | null {
  const cycle = cycleOf(schedule, closingDay);

  if (cycle === null) {
    return null;
  }

  const index = monthIndexOf(date);
  const candidates = [statementOf(cycle, index), statementOf(cycle, index - 1)]
    .filter(({ nominal, closing }) => nominal === date && closing >= cycle.billsFrom);
  const closed = today === undefined ? undefined : candidates.find(({ closing }) => closing < today);

  return closed ?? candidates[0] ?? null;
}

/** The sum of one card's transactions of one date, in minor units. */
export interface DailyTotal {
  date: string;
  total: bigint;
}

/**
 * @param {bigint} openingBalance - The card's opening balance.
 * @param {DailyTotal[]} totals - Its anchored daily totals, in any order.
 * @param {string} closing - A closing date (`YYYY-MM-DD`).
 * @returns {bigint} The balance at the closing date.
 */
export function balanceAt(openingBalance: bigint, totals: DailyTotal[], closing: string): bigint {
  return totals.reduce((balance, { date, total }) => (date <= closing ? balance + total : balance), openingBalance);
}

/**
 * @param {bigint} balance - A card balance (negative when money is owed).
 * @returns {bigint | null} The amount owed, or `null` for a zero or credit balance.
 */
export function amountOwed(balance: bigint): bigint | null {
  return balance < 0n ? -balance : null;
}
