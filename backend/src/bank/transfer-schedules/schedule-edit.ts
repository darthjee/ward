// The changes one PATCH body makes to a locked schedule, checked in the order 400 → 422 → 409.

import type { Account } from '../entities/account.entity.js';
import type { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import type { UpdateTransferScheduleDto } from './dto/update-transfer-schedule.dto.js';
import { assertScheduleAccounts, resolvedAccount, type ScheduleAccountIds } from './schedule-account-validator.js';
import { assertEndsOn, invalidSchedule, scheduleAmount } from './schedule-input.js';
import { scheduleStopped } from './transfer-schedule-conflicts.js';

/** The plain editable fields: body key -> entity property. */
const COPIED_FIELDS = [
  ['source_account_id', 'sourceAccountId'],
  ['destination_account_id', 'destinationAccountId'],
  ['description', 'description'],
  ['notes', 'notes'],
  ['due_day', 'dueDay'],
  ['due_month', 'dueMonth'],
  ['starts_on', 'startsOn'],
  ['ends_on', 'endsOn'],
] as const;

/** The recurrence properties: changing one moves the floor. */
const RECURRENCE_FIELDS = ['dueDay', 'dueMonth', 'startsOn'] as const;

/**
 * @param {TransferSchedule} schedule - The locked schedule.
 * @param {UpdateTransferScheduleDto} dto - The validated body.
 * @returns {Partial<TransferSchedule>} The plain fields sent.
 */
function sentFields(schedule: TransferSchedule, dto: UpdateTransferScheduleDto): Partial<TransferSchedule> {
  if (schedule.frequency === 'monthly' && dto.due_month !== undefined) {
    throw invalidSchedule('due_month is not allowed on a monthly schedule');
  }

  return Object.fromEntries(
    COPIED_FIELDS.filter(([field]) => dto[field] !== undefined).map(([field, property]) => [property, dto[field]]),
  );
}

/**
 * @param {TransferSchedule} schedule - The locked schedule.
 * @param {UpdateTransferScheduleDto} dto - The validated body.
 * @returns {ScheduleAccountIds} The account ids the edit results in.
 */
function resultingIds(schedule: TransferSchedule, dto: UpdateTransferScheduleDto): ScheduleAccountIds {
  return {
    sourceAccountId: dto.source_account_id ?? schedule.sourceAccountId,
    destinationAccountId: dto.destination_account_id ?? schedule.destinationAccountId,
  };
}

/**
 * The accounts are checked only when the body sends `amount` or an account id, against the
 * resulting pair. With `amount` the source's current currency is saved; without it both accounts
 * must still be in the stored one.
 * @param {TransferSchedule} schedule - The locked schedule.
 * @param {UpdateTransferScheduleDto} dto - The validated body.
 * @param {Map<number, Account>} accounts - The owner's locked accounts.
 * @returns {Partial<TransferSchedule>} The new `amount` and `currency`, when `amount` was sent.
 * @throws {ConflictException} 409 `SCHEDULE_STOPPED`, after every 400 and 422.
 */
function checkedAccounts(
  schedule: TransferSchedule,
  dto: UpdateTransferScheduleDto,
  accounts: Map<number, Account>,
): Partial<TransferSchedule> {
  const stopped = schedule.status === 'stopped';

  if ([dto.amount, dto.source_account_id, dto.destination_account_id].every((value) => value === undefined)) {
    if (stopped) {
      throw scheduleStopped();
    }

    return {};
  }

  const ids = resultingIds(schedule, dto);
  const pair = { source: accounts.get(ids.sourceAccountId) ?? null, destination: accounts.get(ids.destinationAccountId) ?? null };

  if (dto.amount === undefined) {
    assertScheduleAccounts(ids, pair, { currency: schedule.currency, stopped });

    return {};
  }

  const amount = scheduleAmount(dto.amount, resolvedAccount(pair.source)?.currency ?? null);
  const { source } = assertScheduleAccounts(ids, pair, { stopped });

  return { amount, currency: source.currency };
}

/**
 * @param {TransferSchedule} schedule - The locked schedule.
 * @param {UpdateTransferScheduleDto} dto - The validated body.
 * @param {Map<number, Account>} accounts - The owner's locked accounts.
 * @param {string} today - Today (UTC), the new floor when the recurrence changes.
 * @returns {Partial<TransferSchedule>} Every column to write, `lastSweptOn` cleared.
 * @throws {BadRequestException} For a wrong `due_month`, amount or `ends_on`.
 * @throws {UnprocessableEntityException} 422 on an account or currency rule.
 * @throws {ConflictException} 409 `SCHEDULE_STOPPED` or `ACCOUNT_ARCHIVED`.
 */
export function scheduleChanges(
  schedule: TransferSchedule,
  dto: UpdateTransferScheduleDto,
  accounts: Map<number, Account>,
  today: string,
): Partial<TransferSchedule> {
  const fields = sentFields(schedule, dto);
  assertEndsOn(fields.startsOn ?? schedule.startsOn, fields.endsOn === undefined ? schedule.endsOn : fields.endsOn);
  const money = checkedAccounts(schedule, dto, accounts);
  const moved = RECURRENCE_FIELDS.some((field) => fields[field] !== undefined && fields[field] !== schedule[field]);

  return { ...fields, ...money, ...(moved ? { eligibleFrom: today } : {}), lastSweptOn: null };
}
