import { isBillPaymentPair } from './controllers/transferRow.js';

/**
 * The hint of a linked bill-payment row, which has no Delete.
 *
 * @description Such a row can only go away by undoing the payment from the bill.
 * @param {object} props - Component props.
 * @param {object} props.transaction - The ledger row (`payment_generated`, `transfer`).
 * @returns {React.ReactElement|null} The hint, or `null` when the row is not a bill-payment pair.
 */
export default function BillPaymentUndoHint({ transaction }) {
  if (!isBillPaymentPair(transaction)) {
    return null;
  }

  return <span className="small text-muted ms-2">Undo the payment from the bill</span>;
}
