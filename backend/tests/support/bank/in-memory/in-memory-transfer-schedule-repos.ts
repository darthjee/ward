import { createInMemoryBankRepo, type InMemoryBankRepo } from './in-memory-bank-repos.js';
import { matches, mysqlError, type Where } from './in-memory-where.js';
import type { Account } from '../../../../src/bank/entities/account.entity.js';
import { TransferOccurrence } from '../../../../src/bank/entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../../../../src/bank/entities/transfer-schedule.entity.js';
import type { Transfer } from '../../../../src/bank/entities/transfer.entity.js';

export interface InMemoryTransferScheduleRepos {
  transferSchedules: InMemoryBankRepo<TransferSchedule>;
  transferOccurrences: InMemoryBankRepo<TransferOccurrence>;
}

// `(schedule_id, nominal_date)`, `(schedule_id, period_key)` and `(transfer_id)` are unique.
function checkOccurrenceKeys(occurrence: TransferOccurrence, others: TransferOccurrence[]): void {
  const clash = others.some((other) =>
    (other.scheduleId === occurrence.scheduleId &&
      (other.nominalDate === occurrence.nominalDate || other.periodKey === occurrence.periodKey)) ||
    (occurrence.transferId !== null && other.transferId === occurrence.transferId));

  if (clash) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

/**
 * The `bank_transfer_schedules` / `bank_transfer_occurrences` stand-ins, with their unique keys
 * and FK actions: account delete and schedule delete cascade, transfer delete sets NULL.
 * Patches `accounts.delete` and `transfers.delete` for those actions.
 */
export function createInMemoryTransferScheduleRepos(
  accounts: InMemoryBankRepo<Account>,
  transfers: InMemoryBankRepo<Transfer>,
): InMemoryTransferScheduleRepos {
  const transferSchedules = createInMemoryBankRepo(TransferSchedule);
  const transferOccurrences = createInMemoryBankRepo(TransferOccurrence, checkOccurrenceKeys);
  const createSchedule = transferSchedules.create;
  // Like the nullable columns and the column default.
  transferSchedules.create = (fields: Partial<TransferSchedule>): TransferSchedule =>
    createSchedule({ description: null, notes: null, dueMonth: null, endsOn: null, lastSweptOn: null, ...fields });
  const createOccurrence = transferOccurrences.create;
  transferOccurrences.create = (fields: Partial<TransferOccurrence>): TransferOccurrence =>
    createOccurrence({ reason: null, attemptCount: 0, failedOn: null, transferId: null, ...fields });

  const deleteSchedules = transferSchedules.delete;
  transferSchedules.delete = async (where: Where) => {
    const doomed = new Set(transferSchedules.rows.filter((row) => matches(row, where)).map((row) => row.id));
    const result = await deleteSchedules(where);
    const kept = transferOccurrences.rows.filter((row) => !doomed.has(row.scheduleId));
    transferOccurrences.rows.splice(0, transferOccurrences.rows.length, ...kept);
    return result;
  };

  const deleteAccount = accounts.delete;
  accounts.delete = async (where: Where) => {
    const doomed = new Set(accounts.rows.filter((row) => matches(row, where)).map((row) => row.id));
    const result = await deleteAccount(where);
    for (const row of [...transferSchedules.rows]) {
      if (doomed.has(row.sourceAccountId) || doomed.has(row.destinationAccountId)) {
        await transferSchedules.delete({ id: row.id });
      }
    }
    return result;
  };

  const deleteTransfer = transfers.delete;
  transfers.delete = async (where: Where) => {
    const doomed = new Set(transfers.rows.filter((row) => matches(row, where)).map((row) => row.id));
    const result = await deleteTransfer(where);
    for (const row of transferOccurrences.rows) {
      if (row.transferId !== null && doomed.has(row.transferId)) row.transferId = null;
    }
    return result;
  };

  return { transferSchedules, transferOccurrences };
}
