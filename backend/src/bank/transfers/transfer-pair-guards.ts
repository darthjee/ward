import { transferCounterpartCleared } from './transfer-conflicts.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { billPaymentTransaction } from '../bills/bill-conflicts.js';
import type { Reconciliation } from '../entities/reconciliation.entity.js';
import { transactionCleared } from '../reconciliations/reconciliation-conflicts.js';
import type { LockedTransaction } from '../reconciliations/reconciliation.query.js';
import type { PaymentGeneratedQuery } from '../transactions/payment-generated.query.js';
import { cleared } from '../transactions/transaction-edit-rules.js';

/** A side of a transfer as re-read under the locks. */
export interface GuardedSide {
  id: number;
  locked: LockedTransaction;
  open: Reconciliation | null;
}

/**
 * Defence in depth for the pair DELETE: the service rejects a bill-payment row on an unlocked
 * pre-read, so the rows are checked again under the pair locks (a payment may have been linked since).
 * @param {PaymentGeneratedQuery} paymentGenerated - The owner-scoped payment-generated lookup.
 * @param {OwnerContext} owner - The resolved owner.
 * @param {GuardedSide[]} sides - The two sides of the pair.
 * @returns {Promise<void>}
 * @throws {ConflictException} 409 `BILL_PAYMENT_TRANSACTION` when a side is a bill-payment row.
 */
export async function assertNotBillPayment(paymentGenerated: PaymentGeneratedQuery, owner: OwnerContext, sides: GuardedSide[]): Promise<void> {
  for (const side of sides) {
    if (await paymentGenerated.isPaymentGenerated(owner, side.id)) {
      throw billPaymentTransaction();
    }
  }
}

/**
 * The addressed side always wins: its own code names the statement the caller can act on.
 * @param {GuardedSide} addressed - The addressed side.
 * @param {GuardedSide} counterpart - The other side.
 * @returns {void}
 * @throws {ConflictException} 409 `TRANSACTION_CLEARED` or `TRANSFER_COUNTERPART_CLEARED`.
 */
export function assertDeletable(addressed: GuardedSide, counterpart: GuardedSide): void {
  if (cleared(addressed.locked, addressed.open)) {
    throw transactionCleared();
  }

  if (cleared(counterpart.locked, counterpart.open)) {
    throw transferCounterpartCleared();
  }
}
