import { TransactionWriter } from '../../../../src/bank/transactions/transaction.writer.js';
import { TransferPairWriter } from '../../../../src/bank/transfers/transfer-pair.writer.js';

/** The collaborators shared by `TransferPairWriter` and `TransactionWriter`. */
export interface WriterCollaborators {
  paymentGenerated: unknown;
  reconciliationQuery: unknown;
  registry: unknown;
  counterpartQuery: unknown;
  billLinks: unknown;
}

/**
 * Builds a `TransferPairWriter` and a `TransactionWriter` over the same repository and collaborators,
 * so the writers' argument list is defined in one place.
 * @param {unknown} transactionRepository - The transaction repository (or a `{ manager }` double).
 * @param {WriterCollaborators} collaborators - The payment-generated, reconciliation, registry, counterpart and bill link doubles.
 * @returns {{ writer: TransactionWriter, pairWriter: TransferPairWriter }} Both writers.
 */
export function buildTransactionWriters(
  transactionRepository: unknown,
  collaborators: WriterCollaborators,
): { writer: TransactionWriter; pairWriter: TransferPairWriter } {
  const { paymentGenerated, reconciliationQuery, registry, counterpartQuery, billLinks } = collaborators;
  const pairWriter = new TransferPairWriter(
    transactionRepository as never, paymentGenerated as never, reconciliationQuery as never, registry as never, counterpartQuery as never, billLinks as never,
  );
  const writer = new TransactionWriter(
    transactionRepository as never, paymentGenerated as never, reconciliationQuery as never, registry as never, counterpartQuery as never, billLinks as never, pairWriter,
  );

  return { writer, pairWriter };
}
