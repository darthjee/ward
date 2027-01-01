// Balances, cash flows and points of an effective history range (see
// `docs/agents/specs/investment-valuation-history/history-and-returns.md`, *Balances*, *Series*
// and *Figures*). Pure; money is `bigint` minor units.

/** The sums of the rows of one date. */
export interface DateTotals {
  date: string;
  /** Every row of the date. */
  total: bigint;
  /** Only its `application` and `withdrawal` rows (the external cash flows). */
  externalFlow: bigint;
}

/** The net external cash flow of one date of the range. */
export interface CashFlow {
  date: string;
  amount: bigint;
}

/** A balance at the end of a date. */
export interface HistoryPoint {
  date: string;
  balance: bigint;
}

/** The figures of a range. */
export interface HistorySeries {
  /** Balance at the start of `from`. */
  beginningBalance: bigint;
  /** Balance at the end of `to`. */
  endingBalance: bigint;
  netCashFlow: bigint;
  /** `endingBalance - beginningBalance - netCashFlow`. */
  gain: bigint;
  flows: CashFlow[];
  /** `from`, every date with a row and `to`, ascending and without duplicates. */
  points: HistoryPoint[];
}

/** What the series is built from. */
export interface HistorySeriesInput {
  openingBalance: bigint;
  /** The effective first day. */
  from: string;
  /** The effective last day. */
  to: string;
  /** One entry per date with rows, ascending, from the opening date to `to`. */
  totals: DateTotals[];
}

/**
 * @param {HistorySeriesInput} input - The effective range and the per-date totals.
 * @returns {HistorySeries} The balances, flows, gain and points.
 */
export function buildHistorySeries({ openingBalance, from, to, totals }: HistorySeriesInput): HistorySeries {
  const counted = totals.filter(({ date }) => date <= to);
  const inRange = counted.filter(({ date }) => date >= from);
  const beginningBalance = counted
    .filter(({ date }) => date < from)
    .reduce((balance, { total }) => balance + total, openingBalance);
  const balances = new Map<string, bigint>([[from, beginningBalance]]);
  let endingBalance = beginningBalance;

  for (const { date, total } of inRange) {
    endingBalance += total;
    balances.set(date, endingBalance);
  }

  balances.set(to, endingBalance);

  const netCashFlow = inRange.reduce((sum, { externalFlow }) => sum + externalFlow, 0n);

  return {
    beginningBalance,
    endingBalance,
    netCashFlow,
    gain: endingBalance - beginningBalance - netCashFlow,
    flows: inRange.map(({ date, externalFlow }) => ({ date, amount: externalFlow })),
    points: [...balances].map(([date, balance]) => ({ date, balance })),
  };
}
