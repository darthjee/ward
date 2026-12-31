import type { EntityManager } from 'typeorm';
import type { BillLinkQuery } from './bill-link.query.js';
import { statementOf } from './transaction-edit-rules.js';
import { serializeTransaction, type TransactionResponse } from './transaction-response.js';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import type { Account } from '../entities/account.entity.js';
import type { CategoryKind } from '../entities/category.entity.js';
import type { Transaction } from '../entities/transaction.entity.js';
import type { TransferCounterpartQuery } from '../transfers/transfer-counterpart.query.js';

/** The lookups a response of a saved transaction needs. */
export interface SavedResponseQueries {
  counterpartQuery: TransferCounterpartQuery;
  billLinks: BillLinkQuery;
}

/** A transaction as just saved, with what the write already knows about it. */
export interface SavedTransaction {
  account: Account;
  transaction: Transaction;
  paymentGenerated: boolean;
  categoryKind: CategoryKind | null;
}

/**
 * Assembles the response of an edited transaction inside its write transaction: its statement,
 * its transfer counterpart and, for a payment-generated row only (a non-null `bill` implies it),
 * its bill link. All are non-locking reads.
 * @param {SavedResponseQueries} queries - The counterpart and bill link lookups.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {OwnerContext} owner - The resolved owner.
 * @param {SavedTransaction} saved - The saved transaction and its account.
 * @returns {Promise<TransactionResponse>} Its public view.
 */
export async function savedTransactionResponse(
  queries: SavedResponseQueries,
  manager: EntityManager,
  owner: OwnerContext,
  saved: SavedTransaction,
): Promise<TransactionResponse> {
  const { account, transaction, paymentGenerated, categoryKind } = saved;
  const statement = await statementOf(manager, transaction);
  const counterparts = await queries.counterpartQuery.counterparts(owner, [transaction], manager);
  const bills = await queries.billLinks.links(owner, paymentGenerated ? [transaction.id] : [], manager);

  return serializeTransaction(
    transaction,
    account,
    paymentGenerated,
    statement,
    categoryKind,
    counterparts.get(transaction.id) ?? null,
    bills.get(transaction.id) ?? null,
  );
}
