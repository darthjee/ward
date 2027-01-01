/** How far ahead, in days, an occurrence may be skipped. */
export const SKIP_LIMIT_DAYS = 366;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The UTC date, as the server reads "today" (never the browser's local date).
 *
 * @param {Date} [now] - The current instant (injectable for specs).
 * @returns {string} `YYYY-MM-DD`.
 */
export function utcToday(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Whether **Skip next** is offered: the next occurrence exists and is at most 366 days ahead.
 *
 * @param {{nominal_date: string}|null} next - The schedule's `next_occurrence`.
 * @param {Date} [now] - The current instant (injectable for specs).
 * @returns {boolean} `true` when it can be skipped.
 */
export function canSkipNext(next, now = new Date()) {
  if (!next) return false;

  return next.nominal_date <= utcToday(new Date(now.getTime() + SKIP_LIMIT_DAYS * DAY_MS));
}

/**
 * Whether an occurrence can be unskipped: skipped, with a nominal date of today or later.
 *
 * @param {{state: string, nominal_date: string}} occurrence - The occurrence.
 * @param {Date} [now] - The current instant (injectable for specs).
 * @returns {boolean} `true` when it can be unskipped.
 */
export function canUnskip(occurrence, now = new Date()) {
  return occurrence.state === 'skipped' && occurrence.nominal_date >= utcToday(now);
}
