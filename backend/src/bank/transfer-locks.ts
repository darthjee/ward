import type { EntityManager } from 'typeorm';
import { accountOwnerWhere } from './account-fields.js';
import type { OwnerContext } from '../core/owner-context.js';
import { Account } from './entities/account.entity.js';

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
 * @param {OwnerContext} owner - The resolved owner.
 * @param {number} sourceId - The source account id.
 * @param {number} destinationId - The destination account id (different from the source).
 * @returns {Promise<LockedTransferAccounts>} The locked accounts.
 */
export async function lockTransferAccounts(
  manager: EntityManager,
  owner: OwnerContext,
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
