// The effective range of an investment history request (see
// `docs/agents/specs/investment-valuation-history/history-and-returns.md`, *Range*). Pure: `today`
// is a parameter. All dates are `YYYY-MM-DD`, so they compare as strings.

/** What the range is resolved from. */
export interface HistoryRangeInput {
  /** The requested first day, if any. */
  from?: string;
  /** The requested last day, if any. */
  to?: string;
  openingDate: string;
  /** The date of the account's latest transaction, or `null` when it has none. */
  latestDate: string | null;
  /** UTC today. */
  today: string;
}

/** A resolved range: reversed (rejected), empty (ends before the opening date) or effective. */
export type HistoryRange =
  | { kind: 'reversed' }
  | { kind: 'empty' }
  | { kind: 'effective'; from: string; to: string };

/**
 * Applies, in order: the default `to` (the later of today and the latest transaction), the default
 * `from` (the opening date, or `to` when `to` is earlier), the reversed check, the empty check and
 * the clamp of `from` to the opening date.
 *
 * @param {HistoryRangeInput} input - The request and the account's dates.
 * @returns {HistoryRange} The resolved range.
 */
export function resolveHistoryRange({ from, to, openingDate, latestDate, today }: HistoryRangeInput): HistoryRange {
  const end = to ?? (latestDate !== null && latestDate > today ? latestDate : today);
  const start = from ?? (end < openingDate ? end : openingDate);

  if (start > end) {
    return { kind: 'reversed' };
  }

  if (end < openingDate) {
    return { kind: 'empty' };
  }

  return { kind: 'effective', from: start < openingDate ? openingDate : start, to: end };
}
