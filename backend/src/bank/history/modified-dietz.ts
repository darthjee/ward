import type { HistorySeries } from './history-series.js';

// The Modified Dietz return of a range, computed exactly with integers (see
// `docs/agents/specs/investment-valuation-history/history-and-returns.md`, *Modified Dietz*).

const DAY_MS = 24 * 60 * 60 * 1000;

/** Why a return percentage is unavailable. */
export type ReturnUnavailableReason = 'before_opening_date' | 'zero_length_period' | 'non_positive_denominator';

/** The percentage, or the reason there is none: exactly one of the two is `null`. */
export interface ReturnResult {
  percentage: string | null;
  reason: ReturnUnavailableReason | null;
}

/** An effective range with its figures. */
export type ReturnPeriod = Pick<HistorySeries, 'beginningBalance' | 'gain' | 'flows'> & { from: string; to: string };

/**
 * @param {ReturnPeriod | null} period - The range and its figures, or `null` for an empty range.
 * @returns {ReturnResult} The percentage in percent units with 2 decimals, or the reason: an empty
 *   range, then `from === to`, then a denominator that is not positive.
 */
export function modifiedDietz(period: ReturnPeriod | null): ReturnResult {
  if (period === null) {
    return unavailable('before_opening_date');
  }

  const { from, to, beginningBalance, gain, flows } = period;

  if (from === to) {
    return unavailable('zero_length_period');
  }

  const length = daysThrough(from, to);
  const denominator = flows.reduce(
    (sum, { date, amount }) => sum + amount * daysThrough(date, to),
    beginningBalance * length,
  );

  if (denominator <= 0n) {
    return unavailable('non_positive_denominator');
  }

  return { percentage: formatHundredths(divideRounded(gain * length * 10000n, denominator)), reason: null };
}

function unavailable(reason: ReturnUnavailableReason): ReturnResult {
  return { percentage: null, reason };
}

// Calendar days from `first` to `last`, both included (UTC midnights, so no DST).
function daysThrough(first: string, last: string): bigint {
  return BigInt((Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / DAY_MS + 1);
}

// Integer division rounding half away from zero; `denominator` is positive.
function divideRounded(numerator: bigint, denominator: bigint): bigint {
  const magnitude = numerator < 0n ? -numerator : numerator;
  const quotient = magnitude / denominator + ((magnitude % denominator) * 2n >= denominator ? 1n : 0n);

  return numerator < 0n ? -quotient : quotient;
}

// `-33` is `"-0.33"`; zero is never negative (`bigint` has no `-0`).
function formatHundredths(hundredths: bigint): string {
  const magnitude = hundredths < 0n ? -hundredths : hundredths;
  const sign = hundredths < 0n ? '-' : '';

  return `${sign}${magnitude / 100n}.${String(magnitude % 100n).padStart(2, '0')}`;
}
