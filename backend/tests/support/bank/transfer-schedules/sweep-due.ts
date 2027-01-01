import { todayUtc } from '../../../../src/bank/ledger-date.js';
import { addDays, shiftWeekend } from '../../../../src/bank/occurrence-generator.js';

// A monthly due day whose occurrence is due on the real clock, whatever the weekday the suite
// runs on: the latest weekday up to today is at most 2 days back, inside the late window.

/** @returns {string} Today (UTC). */
export const today = (): string => todayUtc(new Date());

/** @returns {string} The latest weekday up to today: nominal and effective date of the due occurrence. */
export function dueDate(): string {
  let date = today();

  while (shiftWeekend(date) !== date) date = addDays(date, -1);

  return date;
}

/** @returns {number} The `due_day` making {@link dueDate} a nominal date. */
export const dueDay = (): number => Number(dueDate().slice(8));
