import type { EntityManager } from 'typeorm';
import type { OwnerContext, OwnerScope } from '../../core/owner/owner-context.js';
import { accountOwnerWhere } from '../account-fields.js';
import { Account } from '../entities/account.entity.js';
import { Transfer } from '../entities/transfer.entity.js';
import { lockAccount } from '../reconciliations/reconciliation-guards.js';
import type { LockedTransaction, ReconciliationQuery } from '../reconciliations/reconciliation.query.js';

/** The two accounts of a transfer, as read under their locks; `null` when not (or no longer) the owner's. */
export interface LockedTransferAccounts {
  source: Account | null;
  destination: Account | null;
}

/**
 * Share-locks (`pessimistic_read`) both accounts of a transfer with
 * owner-scoped reads, always in **ascending account id order**, so opposite
 * transfers (A→B and B→A) never take their locks inverted. The caller applies
 * the rules to what was read.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {OwnerScope} owner - The data owner scope (no role).
 * @param {number} sourceId - The source account id.
 * @param {number} destinationId - The destination account id (different from the source).
 * @returns {Promise<LockedTransferAccounts>} The locked accounts.
 */
export async function lockTransferAccounts(
  manager: EntityManager,
  owner: OwnerScope,
  sourceId: number,
  destinationId: number,
): Promise<LockedTransferAccounts> {
  const locked = new Map<number, Account | null>();

  for (const id of [sourceId, destinationId].sort((a, b) => a - b)) {
    locked.set(id, await manager.getRepository(Account).findOne({
      where: { ...accountOwnerWhere(owner), id },
      lock: { mode: 'pessimistic_read' },
    }));
  }

  return { source: locked.get(sourceId) ?? null, destination: locked.get(destinationId) ?? null };
}

/**
 * Locks (`FOR UPDATE`, through `lockAccount`) both accounts of a pair-wide edit or delete, always in
 * **ascending account id order**, never the edited side first.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {OwnerContext} owner - The resolved owner.
 * @param {[number, number]} accountIds - The two account ids, in any order.
 * @returns {Promise<Map<number, Account>>} The locked accounts by id.
 * @throws {NotFoundException} The uniform 404 when an account is not (or no longer) the owner's.
 */
export async function lockPairAccounts(
  manager: EntityManager,
  owner: OwnerContext,
  accountIds: [number, number],
): Promise<Map<number, Account>> {
  const locked = new Map<number, Account>();

  for (const id of [...accountIds].sort((a, b) => a - b)) {
    locked.set(id, await lockAccount(manager, owner, id));
  }

  return locked;
}

/**
 * Reads the `bank_transfers` row `FOR UPDATE`: the lock after the accounts (and statements) and
 * before the transaction rows.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {number} transferId - The transfer id.
 * @returns {Promise<Transfer | null>} The locked row, or `null` when it is gone.
 */
export async function lockTransfer(manager: EntityManager, transferId: number): Promise<Transfer | null> {
  return manager.getRepository(Transfer).findOne({ where: { id: transferId }, lock: { mode: 'pessimistic_write' } });
}

/**
 * Locks (`FOR UPDATE`) the transaction rows of a pair, one at a time in **ascending transaction id
 * order** (the two rows live on different accounts, and the row lock is account-scoped).
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {ReconciliationQuery} query - The row lock.
 * @param {Array<{ id: number, accountId: number }>} rows - The rows to lock, in any order.
 * @returns {Promise<Map<number, LockedTransaction>>} The locked rows by id; a row that is gone is absent.
 */
export async function lockPairRows(
  manager: EntityManager,
  query: ReconciliationQuery,
  rows: Array<{ id: number; accountId: number }>,
): Promise<Map<number, LockedTransaction>> {
  const locked = new Map<number, LockedTransaction>();

  for (const { id, accountId } of [...rows].sort((a, b) => a.id - b.id)) {
    for (const row of await query.lockTransactions(manager, accountId, [id])) {
      locked.set(row.id, row);
    }
  }

  return locked;
}
