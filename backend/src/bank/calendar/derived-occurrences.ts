import type { BillSource } from '../bills/bill-schedule.js';
import type { CardStatementBalancesQuery } from '../bills/card-statement-balances.query.js';
import { amountOwed, balanceAt, cardStatementsBetween, type CardStatement } from '../card-cycle.js';
import { occurrencesBetween, type Occurrence } from '../occurrence-generator.js';

/** One occurrence of a recurring source, before its payment is matched. */
export interface DerivedOccurrence {
  source: BillSource;
  occurrence: Occurrence;
}

/** The effective-date range of a read, and the day it is made. */
export interface OccurrenceRange {
  from: string;
  to: string;
  today: string;
}

/**
 * The recurring occurrences of the sources whose effective date is in the range.
 * Card statements carry their own `expected` amount (on a copy of the source),
 * `null` when nothing is owed: see {@link isPayable}. All cards are priced with
 * **one** balances query.
 * @param {BillSource[]} sources - The scheduled sources.
 * @param {OccurrenceRange} range - The range and today.
 * @param {CardStatementBalancesQuery} balances - The card ledger read.
 * @returns {Promise<DerivedOccurrence[]>} The occurrences, unsorted.
 */
export async function derivedOccurrences(
  sources: BillSource[],
  range: OccurrenceRange,
  balances: CardStatementBalancesQuery,
): Promise<DerivedOccurrence[]> {
  const { from, to, today } = range;
  const scheduled = sources.filter(({ kind }) => kind !== 'credit_card').flatMap((source) =>
    occurrencesBetween(source.schedule, from, to).map((occurrence) => ({ source, occurrence })));
  const statements = sources.filter(({ kind }) => kind === 'credit_card').flatMap((source) =>
    cardStatementsBetween(source.schedule, source.closingDay, from, to, today).map((occurrence) => ({ source, occurrence })));

  return [...scheduled, ...await priced(statements, balances)];
}

/**
 * A card statement that owes nothing is only shown when it has a payment row;
 * every other occurrence is always shown.
 * @param {BillSource} source - The occurrence's (priced) source.
 * @returns {boolean} Whether the occurrence exists without a payment row.
 */
export function isPayable(source: BillSource): boolean {
  return source.kind !== 'credit_card' || source.expected !== null;
}

/**
 * @param {Array<{ source: BillSource; occurrence: CardStatement }>} statements - The card statements.
 * @param {CardStatementBalancesQuery} balances - The card ledger read.
 * @returns {Promise<DerivedOccurrence[]>} Each one with the amount owed at its closing date.
 */
async function priced(
  statements: Array<{ source: BillSource; occurrence: CardStatement }>,
  balances: CardStatementBalancesQuery,
): Promise<DerivedOccurrence[]> {
  if (statements.length === 0) {
    return [];
  }

  const cards = new Map(statements.map(({ source }) => [source.account.id, source.account]));
  const maxClosing = statements.map(({ occurrence }) => occurrence.closing).sort().at(-1) as string;
  const totals = await balances.dailyTotals([...cards.values()], maxClosing);

  return statements.map(({ source, occurrence }) => {
    const balance = balanceAt(source.account.openingBalance, totals.get(source.account.id) ?? [], occurrence.closing);

    return { source: { ...source, expected: amountOwed(balance) }, occurrence };
  });
}
