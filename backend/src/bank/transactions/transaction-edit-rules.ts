import type { EntityManager } from 'typeorm';
import { PROVIDER_EXPENSE_TYPE } from './transaction-response.js';
import { hasMinRole, OrgRole, orgRoleForbidden } from '../../core/owner/org-role.js';
import { ownerRole, type OwnerContext } from '../../core/owner/owner-context.js';
import type { Account } from '../entities/account.entity.js';
import { Reconciliation } from '../entities/reconciliation.entity.js';
import type { Transaction } from '../entities/transaction.entity.js';
import { transactionCleared } from '../reconciliations/reconciliation-conflicts.js';
import { shouldAutoUntick } from '../reconciliations/reconciliation-eligibility.js';
import type { LockedTransaction } from '../reconciliations/reconciliation.query.js';

// The per-row rules of a transaction PATCH, shared by `TransactionWriter` and `TransferPairWriter`
// (see `docs/agents/modules/bank/reconciliation.md`, *Lock matrix*).

/** The validated fields of a transaction PATCH; an `undefined` field is left as stored. */
export interface TransactionEdit {
  date?: string;
  /** The parsed amount, in minor units of the account currency. */
  amount?: bigint;
  description?: string;
  notes?: string | null;
  counterparty?: string | null;
}

/**
 * A row linked to the open statement is ticked; a link to any other statement means a finished one.
 * @param {LockedTransaction} row - The locked row.
 * @param {Reconciliation | null} open - The open statement of the row's account.
 * @returns {boolean} Whether the row is ticked.
 */
export function ticked(row: LockedTransaction, open: Reconciliation | null): boolean {
  return row.reconciliationId !== null && open !== null && row.reconciliationId === open.id;
}

/**
 * @param {LockedTransaction} row - The locked row.
 * @param {Reconciliation | null} open - The open statement of the row's account.
 * @returns {boolean} Whether the row belongs to a finished statement.
 */
export function cleared(row: LockedTransaction, open: Reconciliation | null): boolean {
  return row.reconciliationId !== null && !ticked(row, open);
}

/**
 * Compares values, not strings: `"10"` and `"10.00"` parse to the same minor units.
 * @param {LockedTransaction} row - The locked row.
 * @param {Reconciliation | null} open - The open statement of the row's account.
 * @param {TransactionEdit} edit - The validated fields.
 * @returns {void}
 * @throws {ConflictException} 409 `TRANSACTION_CLEARED` when a cleared row changes its amount or date.
 */
export function assertEditAllowed(row: LockedTransaction, open: Reconciliation | null, edit: TransactionEdit): void {
  const amountChanged = edit.amount !== undefined && edit.amount !== row.amount;
  const dateChanged = edit.date !== undefined && edit.date !== row.date;

  if (cleared(row, open) && (amountChanged || dateChanged)) {
    throw transactionCleared();
  }
}

/**
 * Fail-closed: every role below `admin` (known or not) may not edit a payment-generated
 * transaction; `owner`, `admin` and the personal context may. The flag is the single
 * owner-scoped EXISTS the update runs for every role (and returns in the response), so a bill
 * payment of another owner or context never makes the transaction payment-generated.
 * @param {OwnerContext} owner - The resolved owner.
 * @param {boolean} paymentGenerated - Whether a bill payment of the owner generated the row.
 * @returns {void}
 * @throws {ForbiddenException} The uniform 403.
 */
export function assertMayEdit(owner: OwnerContext, paymentGenerated: boolean): void {
  if (paymentGenerated && !hasMinRole(ownerRole(owner), OrgRole.ADMIN)) {
    throw orgRoleForbidden();
  }
}

/**
 * Applies the sent fields to the row, and unticks it when a date edit moves it out of the open
 * statement's range.
 * @param {Account} account - The row's account.
 * @param {Transaction} transaction - The row, mutated in place.
 * @param {LockedTransaction} locked - The row as locked, before the edit.
 * @param {Reconciliation | null} open - The open statement of the account.
 * @param {TransactionEdit} edit - The validated fields.
 * @returns {void}
 */
export function applyEdit(
  account: Account,
  transaction: Transaction,
  locked: LockedTransaction,
  open: Reconciliation | null,
  edit: TransactionEdit,
): void {
  if (edit.amount !== undefined) {
    transaction.amount = edit.amount;
    clearMarkOnPayment(account, transaction);
  }

  Object.assign(
    transaction,
    definedFields({ date: edit.date, description: edit.description, notes: edit.notes, counterparty: edit.counterparty }),
  );

  if (open && ticked(locked, open) && edit.date !== undefined && shouldAutoUntick(edit.date, open, account)) {
    transaction.reconciliationId = null;
  }
}

/**
 * The account-scoped lookup of a row's statement: a statement of another account is never joined.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {Transaction} transaction - The row.
 * @returns {Promise<Reconciliation | null>} Its statement, or `null`.
 */
export async function statementOf(manager: EntityManager, transaction: Transaction): Promise<Reconciliation | null> {
  if (transaction.reconciliationId === null) {
    return null;
  }

  return manager.getRepository(Reconciliation).findOneBy({ id: transaction.reconciliationId, accountId: transaction.accountId });
}

/**
 * @param {Record<string, unknown>} fields - Candidate fields.
 * @returns {Record<string, unknown>} Only the fields that were sent (not `undefined`).
 */
function definedFields(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}

/**
 * A sent charge edited into a payment (positive amount) loses its hand-off mark, so a payment
 * is never marked; flipping it back yields an unsent charge. Other edits keep the mark.
 * @param {Account} account - The transaction's account.
 * @param {Transaction} transaction - The transaction, with its new amount.
 * @returns {void}
 */
function clearMarkOnPayment(account: Account, transaction: Transaction): void {
  if (account.type === PROVIDER_EXPENSE_TYPE && transaction.amount > 0n) {
    transaction.sentToAccountantAt = null;
  }
}
