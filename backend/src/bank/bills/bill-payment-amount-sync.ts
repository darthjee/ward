import { In, type EntityManager } from 'typeorm';
import { BillPayment } from '../entities/bill-payment.entity.js';

/**
 * Keeps `bank_bill_payments.amount` equal to a bill pair's mirrored amount: the payment (+) and the
 * withdrawal (−) of a paid bill are one linked pair, so a mirrored amount edit changes what the
 * bill was paid for. The stored amount is the positive magnitude. It runs last in the lock order
 * (after the transaction rows). A manual transfer is referenced by no bill payment, so nothing
 * matches and nothing is written; the charge row and `paid_on` are never touched.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {number[]} transactionIds - The two sides of the pair.
 * @param {bigint} amount - The new amount of either side (any sign).
 * @returns {Promise<void>}
 */
export async function syncBillPaymentAmount(manager: EntityManager, transactionIds: number[], amount: bigint): Promise<void> {
  const payments = manager.getRepository(BillPayment);
  const magnitude = amount < 0n ? -amount : amount;

  await payments.update({ paymentTransactionId: In(transactionIds) }, { amount: magnitude });
  await payments.update({ withdrawalTransactionId: In(transactionIds) }, { amount: magnitude });
}
