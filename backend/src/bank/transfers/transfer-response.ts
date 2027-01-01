import type { TransactionResponse } from '../transactions/transaction-response.js';

/** The other side of a transfer, as seen from one of its transactions (never its number, balance or currency). */
export interface TransferCounterpartResponse {
  transaction_id: number;
  account_id: number;
  account_name: string;
  account_type: string;
  account_archived: boolean;
  /** Whether the counterpart is in a finished reconciliation statement. */
  cleared: boolean;
}

/** The link of a transaction that is one side of a transfer. */
export interface TransferResponse {
  id: number;
  /** The transfer schedule that generated the pair, or `null`. */
  schedule_id: number | null;
  counterpart: TransferCounterpartResponse;
}

/** One side of a created transfer. */
export type TransferSideResponse = TransactionResponse & { transfer: TransferResponse };

/** The envelope of `POST <base>/accounts/:accountId/transfers.json`. */
export interface CreatedTransferResponse {
  transfer: {
    id: number;
    source: TransferSideResponse;
    destination: TransferSideResponse;
  };
}
