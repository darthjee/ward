// The locks of every transfer schedule write (see
// `docs/agents/specs/recurring-transfers/execution.md`, *Generating one occurrence*): the schedule
// row first, by id alone, then the accounts.

import type { EntityManager } from 'typeorm';
import type { OwnerScope } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { accountOwnerWhere } from '../account-fields.js';
import type { TransferScheduleQuery } from './transfer-schedule.query.js';
import { Account } from '../entities/account.entity.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';

/** A locked schedule and the owner's locked accounts by id. */
export interface LockedSchedule {
  schedule: TransferSchedule;
  accounts: Map<number, Account>;
}

/**
 * The owner-scoped, non-locking existence read every schedule write runs **before** opening its
 * transaction, so a caller never locks (or waits on) another owner's schedule row. It does not
 * replace the re-check of {@link lockSchedule}.
 * @param {TransferScheduleQuery} query - The owner-scoped schedule lookup.
 * @param {OwnerScope} owner - The data owner scope.
 * @param {number} id - The schedule id.
 * @returns {Promise<void>}
 * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
 */
export async function assertScheduleOwned(query: TransferScheduleQuery, owner: OwnerScope, id: number): Promise<void> {
  if (!await query.findOwned(owner, id)) {
    throw ownerNotFound();
  }
}

/**
 * Locks the schedule `FOR UPDATE`, then share-locks its accounts (and any other wanted) with
 * owner-scoped reads in **ascending account id order**, and re-checks the owner under the locks.
 * It must be the transaction's first read: under `REPEATABLE READ` an earlier plain read would
 * leave later reads stale.
 * @param {EntityManager} manager - The write transaction's manager.
 * @param {OwnerScope} owner - The data owner scope.
 * @param {number} id - The schedule id.
 * @param {Array<number | undefined>} [otherAccountIds] - Accounts an edit is moving to.
 * @returns {Promise<LockedSchedule>} The locked schedule and accounts; an account that is not
 *   (or no longer) the owner's is absent.
 * @throws {NotFoundException} The uniform 404 when the schedule is gone or its source account is
 *   not the owner's.
 */
export async function lockSchedule(
  manager: EntityManager,
  owner: OwnerScope,
  id: number,
  otherAccountIds: Array<number | undefined> = [],
): Promise<LockedSchedule> {
  const schedule = await manager.getRepository(TransferSchedule).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });

  if (!schedule) {
    throw ownerNotFound();
  }

  const wanted = [schedule.sourceAccountId, schedule.destinationAccountId, ...otherAccountIds]
    .filter((accountId): accountId is number => accountId !== undefined);
  const accounts = new Map<number, Account>();

  for (const accountId of [...new Set(wanted)].sort((a, b) => a - b)) {
    const account = await manager.getRepository(Account).findOne({
      where: { ...accountOwnerWhere(owner), id: accountId },
      lock: { mode: 'pessimistic_read' },
    });

    if (account) {
      accounts.set(accountId, account);
    }
  }

  if (!accounts.has(schedule.sourceAccountId)) {
    throw ownerNotFound();
  }

  return { schedule, accounts };
}
