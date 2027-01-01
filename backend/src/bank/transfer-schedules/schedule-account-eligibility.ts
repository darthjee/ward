// The account rules of a transfer schedule (see
// `docs/agents/specs/recurring-transfers/lifecycle.md`, *Account changes*),
// written once: they give a response's `blocked_reason` and the sweep's
// `suppressed` reasons.

import type { Account } from '../entities/account.entity.js';
import type { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { TRANSFER_ACCOUNT_TYPES } from '../transfers/transfer-destination.resolver.js';

/** Why a schedule's pair cannot be written with its accounts as they are now. */
export type ScheduleBlockedReason = 'account_archived' | 'account_unavailable' | 'currency_mismatch';

/** The schedule fields the account rules read. */
export type ScheduleAccountFields = Pick<TransferSchedule, 'sourceAccountId' | 'destinationAccountId' | 'currency'>;

/** The account fields the rules read. */
export type ScheduleAccount = Pick<Account, 'userId' | 'organizationId' | 'type' | 'currency' | 'archivedAt'>;

/**
 * @param {ScheduleAccountFields} schedule - The schedule.
 * @param {ScheduleAccount | null | undefined} source - Its source account, if found.
 * @param {ScheduleAccount | null | undefined} destination - Its destination account, if found.
 * @returns {ScheduleBlockedReason | null} The reason no pair can be written, or `null`.
 */
export function blockedReason(
  schedule: ScheduleAccountFields,
  source: ScheduleAccount | null | undefined,
  destination: ScheduleAccount | null | undefined,
): ScheduleBlockedReason | null {
  if (source?.archivedAt || destination?.archivedAt) {
    return 'account_archived';
  }

  if (!source || !destination || !isUsablePair(schedule, source, destination)) {
    return 'account_unavailable';
  }

  const sameCurrency = source.currency === schedule.currency && destination.currency === schedule.currency;

  return sameCurrency ? null : 'currency_mismatch';
}

/**
 * @param {ScheduleAccountFields} schedule - The schedule.
 * @param {ScheduleAccount} source - The source account.
 * @param {ScheduleAccount} destination - The destination account.
 * @returns {boolean} Whether they are two accounts of one owner, of allowed types.
 */
function isUsablePair(schedule: ScheduleAccountFields, source: ScheduleAccount, destination: ScheduleAccount): boolean {
  const sameOwner = source.userId === destination.userId && source.organizationId === destination.organizationId;
  const distinct = schedule.sourceAccountId !== schedule.destinationAccountId;

  return sameOwner && distinct && [source, destination].every(({ type }) => TRANSFER_ACCOUNT_TYPES.includes(type));
}
