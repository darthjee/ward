import type { BillLinkResponse } from './bill-link.js';
import { formatAmount } from '../currency.js';
import type { LedgerRow } from './ledger.query.js';
import { classificationField, type TransactionClassification } from './transaction-classification.js';
import type { Account } from '../entities/account.entity.js';
import type { CategoryKind } from '../entities/category.entity.js';
import type { Reconciliation } from '../entities/reconciliation.entity.js';
import type { Transaction } from '../entities/transaction.entity.js';
import { isHandOffRow } from '../hand-off.js';
import type { Pagination } from '../pagination.js';
import { reconciliationStatus } from '../reconciliations/reconciliation-balance.js';
import type { TransferResponse } from '../transfers/transfer-response.js';

/** The account type whose charges and refunds carry the accountant hand-off mark. */
export const PROVIDER_EXPENSE_TYPE = 'provider_expense';

/**
 * The hand-off mark, present only on a charge, a refund or an already-marked row of a
 * provider-expense account: the ISO timestamp, or `null` when unsent. Absent everywhere else.
 */
export interface HandOffMark {
  sent_to_accountant_at?: Date | null;
}

/** The movement classification, present only on rows of investment accounts. */
export interface ClassificationMark {
  classification?: TransactionClassification;
}

/** The public view of a transaction (snake_case; never an owner field). */
export interface TransactionResponse extends HandOffMark, ClassificationMark {
  id: number;
  date: string;
  amount: string;
  description: string;
  notes: string | null;
  counterparty: string | null;
  /** The category of the row, or `null` when it has none. */
  category_id: number | null;
  /** Whether a bill payment of the same owner generated the transaction. */
  payment_generated: boolean;
  /** The statement the transaction is ticked on or cleared by, or `null` when it is on none. */
  reconciliation: TransactionReconciliationResponse | null;
  /** The transfer the transaction is one side of, or `null` when it is not linked. */
  transfer: TransferResponse | null;
  /** The bill or debt occurrence whose payment created the transaction, or `null`. */
  bill: BillLinkResponse | null;
  created_at: Date;
  updated_at: Date;
}

/** The statement a transaction is ticked on (`open`) or cleared by (`finished`). */
export interface TransactionReconciliationResponse {
  id: number;
  status: 'open' | 'finished';
  /** `YYYY-MM-DD`. */
  statement_date: string;
}

/** One ledger row of the ledger envelope. */
export interface LedgerRowResponse extends HandOffMark, ClassificationMark {
  id: number;
  date: string;
  amount: string;
  description: string;
  notes: string | null;
  counterparty: string | null;
  /** The category of the row, or `null` when it has none. */
  category_id: number | null;
  /** Whether a bill payment of the same owner generated the transaction. */
  payment_generated: boolean;
  /** The statement the row is ticked on or cleared by, or `null` when it is on none. */
  reconciliation: TransactionReconciliationResponse | null;
  /** The transfer the row is one side of, or `null` when it is not linked. */
  transfer: TransferResponse | null;
  /** The bill or debt occurrence whose payment created the row, or `null`. */
  bill: BillLinkResponse | null;
  balance: string;
}

/** The virtual opening row: its `balance` equals its `amount`. */
export interface LedgerOpeningResponse {
  date: string;
  amount: string;
  balance: string;
}

/** The ledger envelope of `GET <base>/accounts/:accountId/transactions.json`. */
export interface LedgerResponse {
  transactions: LedgerRowResponse[];
  opening: LedgerOpeningResponse | null;
  pagination: Pagination;
  /** The statement date of the latest finished reconciliation, or `null`. */
  last_reconciled_date: string | null;
}

/**
 * @param {Account} account - The transaction's account (its type and currency).
 * @param {bigint} amount - The signed amount, in minor units.
 * @param {Date | null | undefined} sentAt - The stored hand-off mark.
 * @param {CategoryKind | null} categoryKind - The kind of the row's category, or `null`.
 * @returns {HandOffMark} `{ sent_to_accountant_at }` for a charge, a refund or an already-marked
 *   row of a provider-expense account, `{}` otherwise (the key is absent, not `null`).
 */
export function handOffMark(
  account: Account,
  amount: bigint,
  sentAt: Date | null | undefined,
  categoryKind: CategoryKind | null,
): HandOffMark {
  if (account.type !== PROVIDER_EXPENSE_TYPE || (!isHandOffRow(amount, categoryKind) && !sentAt)) {
    return {};
  }

  return { sent_to_accountant_at: sentAt ?? null };
}

/**
 * @param {Transaction} transaction - The transaction.
 * @param {Account} account - Its account (for the currency and the hand-off mark).
 * @param {boolean} paymentGenerated - Whether a bill payment of the same owner references it.
 * @param {Reconciliation | null} statement - The statement it is linked to (looked up within its own
 *   account), or `null` when it is on none.
 * @param {CategoryKind | null} categoryKind - The kind of its category, or `null` when it has none.
 * @param {TransferResponse | null} [transfer] - Its transfer link with the counterpart, or `null`
 *   (the default) when it is not linked.
 * @param {BillLinkResponse | null} [bill] - Its bill link, or `null` (the default) when it has none.
 * @returns {TransactionResponse} Its public view, `amount` as a decimal string.
 */
export function serializeTransaction(
  transaction: Transaction,
  account: Account,
  paymentGenerated: boolean,
  statement: Reconciliation | null,
  categoryKind: CategoryKind | null,
  transfer: TransferResponse | null = null,
  bill: BillLinkResponse | null = null,
): TransactionResponse {
  return {
    id: transaction.id,
    date: transaction.date,
    amount: formatAmount(transaction.amount, account.currency),
    description: transaction.description,
    notes: transaction.notes,
    counterparty: transaction.counterparty,
    category_id: transaction.categoryId ?? null,
    ...classificationField(account.type, transaction.classification),
    ...handOffMark(account, transaction.amount, transaction.sentToAccountantAt, categoryKind),
    payment_generated: paymentGenerated,
    reconciliation: statement
      ? { id: statement.id, status: reconciliationStatus(statement.reconciledAt), statement_date: statement.statementDate }
      : null,
    transfer,
    bill,
    created_at: transaction.createdAt,
    updated_at: transaction.updatedAt,
  };
}

/**
 * Builds the ledger envelope.
 * @param {Account} account - The account (for its currency and opening date).
 * @param {LedgerRow[]} rows - The page's rows.
 * @param {bigint | null} opening - The effective opening amount on the last
 *   page, `null` on every other page.
 * @param {Pagination} pagination - The pagination metadata.
 * @param {string | null} lastReconciledDate - The latest finished statement date, or `null`.
 * @param {Map<number, TransferResponse | null>} [counterparts] - The transfer link of the rows, by
 *   transaction id; a row missing from it is not linked.
 * @param {Map<number, BillLinkResponse | null>} [bills] - The bill link of the rows, by transaction
 *   id; a row missing from it has none.
 * @returns {LedgerResponse} `{ transactions, opening, pagination, last_reconciled_date }`, amounts
 *   and balances as decimal strings in the account's currency.
 */
export function serializeLedger(
  account: Account,
  rows: LedgerRow[],
  opening: bigint | null,
  pagination: Pagination,
  lastReconciledDate: string | null,
  counterparts: Map<number, TransferResponse | null> = new Map(),
  bills: Map<number, BillLinkResponse | null> = new Map(),
): LedgerResponse {
  const format = (minor: bigint): string => formatAmount(minor, account.currency);

  return {
    transactions: rows.map((row) => ({
      id: row.id,
      date: row.date,
      amount: format(row.amount),
      description: row.description,
      notes: row.notes,
      counterparty: row.counterparty,
      category_id: row.categoryId,
      ...classificationField(account.type, row.classification),
      ...handOffMark(account, row.amount, row.sentToAccountantAt, row.categoryKind),
      payment_generated: row.paymentGenerated,
      reconciliation: row.reconciliation
        ? { id: row.reconciliation.id, status: row.reconciliation.status, statement_date: row.reconciliation.statementDate }
        : null,
      transfer: counterparts.get(row.id) ?? null,
      bill: bills.get(row.id) ?? null,
      balance: format(row.balance),
    })),
    opening: opening === null ? null : { date: account.openingDate, amount: format(opening), balance: format(opening) },
    pagination,
    last_reconciled_date: lastReconciledDate,
  };
}
