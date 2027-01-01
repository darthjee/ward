import type {
  TransferOccurrence,
  TransferOccurrenceReason,
  TransferOccurrenceState,
} from '../entities/transfer-occurrence.entity.js';
import type { Pagination } from '../pagination.js';

/** The account of a generated pair's source transaction. */
export interface PairSourceAccount {
  id: number;
  type: string;
}

/** The public view of an occurrence row (snake_case). */
export interface TransferOccurrenceResponse {
  nominal_date: string;
  effective_date: string;
  state: TransferOccurrenceState;
  reason: TransferOccurrenceReason | null;
  transfer_id: number | null;
  source_account: PairSourceAccount | null;
}

/** One page of a schedule's occurrence history. */
export interface TransferOccurrenceListResponse {
  occurrences: TransferOccurrenceResponse[];
  pagination: Pagination;
}

/**
 * @param {TransferOccurrence} row - The occurrence row.
 * @param {PairSourceAccount | null} [source] - The account its pair was taken from, if it has one.
 * @returns {TransferOccurrenceResponse} The public view.
 */
export function serializeOccurrence(
  row: TransferOccurrence,
  source: PairSourceAccount | null = null,
): TransferOccurrenceResponse {
  return {
    nominal_date: row.nominalDate,
    effective_date: row.effectiveDate,
    state: row.state,
    reason: row.reason,
    transfer_id: row.transferId,
    source_account: source,
  };
}
