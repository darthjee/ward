import { ConflictException } from '@nestjs/common';
import type { TransferPair } from './build-transfer-pair.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import type { TransactionEdit } from '../../../../src/bank/transactions/transaction.writer.js';

// Helpers over a `buildTransferPair()` pair, shared by the `TransferPairWriter` specs
// (`transfer-pair.writer`, `transfer-pair.writer.update-concurrency`, `transfer-pair.writer.delete`).

export type SideName = 'source' | 'destination';

export const OTHER: Record<SideName, SideName> = { source: 'destination', destination: 'source' };

/**
 * @param {TransferPair} pair - The pair.
 * @param {SideName} side - The edited side.
 * @param {TransactionEdit} fields - The edit.
 * @returns {Promise<unknown>} The pair writer's update of the side.
 */
export const edit = (pair: TransferPair, side: SideName, fields: TransactionEdit) =>
  pair.pairWriter.update(pair.owner, pair[side].accountId, pair.stored(pair[side].id) as Transaction, fields);

/**
 * @param {TransferPair} pair - The pair.
 * @returns {Transaction[]} A copy of every stored transaction.
 */
export const snapshot = (pair: TransferPair) => pair.repos.transactions.rows.map((row) => ({ ...row }));

/**
 * Asserts the promise rejects with a `ConflictException`.
 * @param {Promise<unknown>} promise - The call.
 * @returns {Promise<unknown>} The conflict's error code.
 */
export async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(ConflictException);
  return ((error as ConflictException).getResponse() as { code?: string }).code;
}

/**
 * Links the side to a finished or an open statement of its account.
 * @param {TransferPair} pair - The pair.
 * @param {SideName} side - The reconciled side.
 * @param {boolean} finished - Whether the statement is finished (cleared) or open (ticked).
 * @returns {Promise<number>} The statement.
 */
export async function reconcile(pair: TransferPair, side: SideName, finished: boolean): Promise<number> {
  const statement = await pair.seedStatement(pair[side].accountId, '2026-01-31', 0n, finished);
  (pair.stored(pair[side].id) as Transaction).reconciliationId = statement.id;

  return statement.id;
}

/**
 * Archives the account.
 * @param {TransferPair} pair - The pair.
 * @param {number} accountId - The account.
 * @returns {void}
 */
export const archive = (pair: TransferPair, accountId: number): void => {
  pair.account(accountId).archivedAt = new Date();
};

/**
 * Makes the source row payment-generated (a bill payment of Checking paid by it).
 * @param {TransferPair} pair - The pair.
 * @returns {void}
 */
export const generate = (pair: TransferPair): void => {
  pair.repos.billPayments.rows.push(
    Object.assign(new BillPayment(), { id: 1, sourceAccountId: pair.checking.id, paymentTransactionId: pair.source.id }),
  );
};
