import { Injectable } from '@nestjs/common';
import type { OwnerScope } from '../../core/owner/owner-context.js';
import { formatAmount } from '../currency.js';
import type { Account } from '../entities/account.entity.js';
import type { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';
import type { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { todayUtc } from '../ledger-date.js';
import { blockedReason } from './schedule-account-eligibility.js';
import { nextOccurrence } from './schedule-recurrence.js';
import type { ScheduleAccountRef, TransferScheduleResponse } from './transfer-schedule-response.js';
import { TransferScheduleQuery } from './transfer-schedule.query.js';

/**
 * @param {Account | undefined} account - The account, if found.
 * @returns {ScheduleAccountRef | null} Its public reference.
 */
function accountRef(account: Account | undefined): ScheduleAccountRef | null {
  return account
    ? { id: account.id, name: account.name, type: account.type, archived: account.archivedAt !== null }
    : null;
}

/**
 * @param {TransferSchedule} schedule - The schedule.
 * @param {Map<number, Account>} accounts - The owner's accounts by id.
 * @param {TransferOccurrence[]} rows - The schedule's recent and future occurrence rows.
 * @param {string} today - Today (UTC).
 * @returns {TransferScheduleResponse} The public view, with the derived fields.
 */
function serializeSchedule(
  schedule: TransferSchedule,
  accounts: Map<number, Account>,
  rows: TransferOccurrence[],
  today: string,
): TransferScheduleResponse {
  const source = accounts.get(schedule.sourceAccountId);
  const destination = accounts.get(schedule.destinationAccountId);
  const next = nextOccurrence(schedule, rows, today);

  return {
    id: schedule.id,
    source_account: accountRef(source),
    destination_account: accountRef(destination),
    amount: formatAmount(schedule.amount, schedule.currency),
    currency: schedule.currency,
    description: schedule.description,
    notes: schedule.notes,
    frequency: schedule.frequency,
    due_day: schedule.dueDay,
    due_month: schedule.dueMonth,
    starts_on: schedule.startsOn,
    ends_on: schedule.endsOn,
    status: schedule.status,
    next_occurrence: next && { nominal_date: next.nominal, effective_date: next.effective },
    blocked_reason: blockedReason(schedule, source, destination),
    created_at: schedule.createdAt,
    updated_at: schedule.updatedAt,
  };
}

/** Builds schedule responses with batched account and occurrence reads (no query per row). */
@Injectable()
export class TransferSchedulePresenter {
  private readonly query: TransferScheduleQuery;

  /**
   * @param {TransferScheduleQuery} query - The batched reads.
   */
  constructor(query: TransferScheduleQuery) {
    this.query = query;
  }

  /**
   * @param {OwnerScope} owner - The data owner scope.
   * @param {TransferSchedule[]} schedules - Schedules already scoped to `owner`.
   * @returns {Promise<TransferScheduleResponse[]>} Their public views, in the same order.
   */
  async present(owner: OwnerScope, schedules: TransferSchedule[]): Promise<TransferScheduleResponse[]> {
    const today = todayUtc(new Date());
    const accountIds = schedules.flatMap((schedule) => [schedule.sourceAccountId, schedule.destinationAccountId]);
    const accounts = await this.query.accountsById(owner, accountIds);
    // Back to 1 January of last year: a yearly period closed before a due-day edit must be seen.
    const since = `${Number(today.slice(0, 4)) - 1}-01-01`;
    const rows = await this.query.periodRows(schedules.map(({ id }) => id), since);

    return schedules.map((schedule) =>
      serializeSchedule(schedule, accounts, rows.filter((row) => row.scheduleId === schedule.id), today));
  }

  /**
   * @param {OwnerScope} owner - The data owner scope.
   * @param {TransferSchedule} schedule - A schedule already scoped to `owner`.
   * @returns {Promise<TransferScheduleResponse>} Its public view.
   */
  async presentOne(owner: OwnerScope, schedule: TransferSchedule): Promise<TransferScheduleResponse> {
    const [response] = await this.present(owner, [schedule]);

    return response;
  }
}
