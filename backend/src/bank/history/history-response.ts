import type { HistorySeries } from './history-series.js';
import type { ReturnResult, ReturnUnavailableReason } from './modified-dietz.js';
import { formatAmount } from '../currency.js';

/** One point of the series: the balance at the end of a date. */
export interface HistoryPointResponse {
  date: string;
  balance: string;
}

/** The public view of an investment history; every key is always present. */
export interface HistoryResponse {
  currency: string;
  from: string | null;
  to: string | null;
  beginning_balance: string | null;
  ending_balance: string | null;
  net_cash_flow: string | null;
  gain: string | null;
  return_percentage: string | null;
  return_unavailable_reason: ReturnUnavailableReason | null;
  points: HistoryPointResponse[];
}

/** An effective range with its series and return. */
export interface EffectiveHistory {
  from: string;
  to: string;
  series: HistorySeries;
  result: ReturnResult;
}

/**
 * @param {string} currency - The account currency.
 * @param {EffectiveHistory} history - The range, series and return.
 * @returns {HistoryResponse} The response, money as signed decimal strings.
 */
export function serializeHistory(currency: string, { from, to, series, result }: EffectiveHistory): HistoryResponse {
  const money = (minor: bigint): string => formatAmount(minor, currency);

  return {
    currency,
    from,
    to,
    beginning_balance: money(series.beginningBalance),
    ending_balance: money(series.endingBalance),
    net_cash_flow: money(series.netCashFlow),
    gain: money(series.gain),
    return_percentage: result.percentage,
    return_unavailable_reason: result.reason,
    points: series.points.map(({ date, balance }) => ({ date, balance: money(balance) })),
  };
}

/**
 * @param {string} currency - The account currency.
 * @param {ReturnResult} result - The (unavailable) return of an empty range.
 * @returns {HistoryResponse} The response of a range ending before the opening date.
 */
export function serializeEmptyHistory(currency: string, result: ReturnResult): HistoryResponse {
  return {
    currency,
    from: null,
    to: null,
    beginning_balance: null,
    ending_balance: null,
    net_cash_flow: null,
    gain: null,
    return_percentage: result.percentage,
    return_unavailable_reason: result.reason,
    points: [],
  };
}
