// The request-time account checks of a transfer schedule, in the order 422 (same account, account
// not found, currency mismatch) → 409 (stopped schedule, archived source).

import { accountArchived } from '../accounts/account-conflicts.js';
import { accountNotFoundInBody, currencyMismatch, transferSameAccount } from '../body-reference-errors.js';
import { scheduleStopped } from './transfer-schedule-conflicts.js';
import type { Account } from '../entities/account.entity.js';
import type { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { TRANSFER_ACCOUNT_TYPES } from '../transfers/transfer-destination.resolver.js';
import type { LockedTransferAccounts } from '../transfers/transfer-locks.js';

/** The resulting account ids of a create or an edit. */
export type ScheduleAccountIds = Pick<TransferSchedule, 'sourceAccountId' | 'destinationAccountId'>;

/** Both accounts, once they passed every check. */
export interface SchedulePair {
  source: Account;
  destination: Account;
}

/** What an edit adds to the checks of a create. */
export interface ScheduleAccountRules {
  /** The currency both accounts must keep (an edit without `amount`). */
  currency?: string;
  /** Whether the edited schedule is `stopped`: 409 once every 422 passed. */
  stopped?: boolean;
}

/**
 * @param {Account | null} account - The owner-scoped read of the source account.
 * @returns {Account | null} It, when it is of a type a transfer may use; otherwise `null`.
 */
export function resolvedAccount(account: Account | null): Account | null {
  return account && TRANSFER_ACCOUNT_TYPES.includes(account.type) ? account : null;
}

/**
 * @param {ScheduleAccountIds} ids - The resulting account ids.
 * @param {LockedTransferAccounts} accounts - The owner-scoped reads of those ids.
 * @param {ScheduleAccountRules} [rules] - The rules of an edit.
 * @returns {SchedulePair} The accounts.
 * @throws {UnprocessableEntityException} 422 `TRANSFER_SAME_ACCOUNT`, `ACCOUNT_NOT_FOUND`
 *   (missing, another owner, disallowed type, archived destination) or `CURRENCY_MISMATCH`.
 * @throws {ConflictException} 409 `SCHEDULE_STOPPED`, or `ACCOUNT_ARCHIVED` for an archived source.
 */
export function assertScheduleAccounts(
  ids: ScheduleAccountIds,
  accounts: LockedTransferAccounts,
  { currency, stopped = false }: ScheduleAccountRules = {},
): SchedulePair {
  if (ids.sourceAccountId === ids.destinationAccountId) {
    throw transferSameAccount();
  }

  const source = resolvedAccount(accounts.source);
  const destination = resolvedAccount(accounts.destination);

  if (!source || !destination || destination.archivedAt) {
    throw accountNotFoundInBody();
  }

  if (source.currency !== destination.currency || source.currency !== (currency ?? source.currency)) {
    throw currencyMismatch();
  }

  if (stopped) {
    throw scheduleStopped();
  }

  if (source.archivedAt) {
    throw accountArchived();
  }

  return { source, destination };
}
