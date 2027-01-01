import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { isIsoDate, todayUtc } from '../ledger-date.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY } from '../mysql-errors.js';
import type { Occurrence } from '../occurrence-generator.js';
import { buildPagination, parsePage } from '../pagination.js';
import { assertScheduleOwned, lockSchedule } from './schedule-lock.js';
import { periodKeyOf, skippableOccurrence } from './schedule-recurrence.js';
import {
  serializeOccurrence,
  type TransferOccurrenceListResponse,
  type TransferOccurrenceResponse,
} from './transfer-occurrence-response.js';
import { TransferOccurrenceQuery } from './transfer-occurrence.query.js';
import {
  invalidOccurrence,
  occurrenceAlreadyRecorded,
  occurrenceNotSkipped,
  scheduleStopped,
} from './transfer-schedule-conflicts.js';
import { TransferScheduleQuery } from './transfer-schedule.query.js';
import { mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';

/** Occurrences per history page. */
export const OCCURRENCES_PER_PAGE = 50;

/**
 * The occurrence history of a transfer schedule, and skip / unskip (lazy `BankModule`). Writes
 * check ownership ({@link assertScheduleOwned}), then are one transaction starting with
 * {@link lockSchedule}.
 */
@Injectable()
export class TransferOccurrenceService {
  private readonly schedules: Repository<TransferSchedule>;
  private readonly scheduleQuery: TransferScheduleQuery;
  private readonly query: TransferOccurrenceQuery;

  /**
   * @param {Repository<TransferSchedule>} schedules - The schedule repository (its manager opens the write transaction).
   * @param {TransferScheduleQuery} scheduleQuery - The owner-scoped schedule lookup.
   * @param {TransferOccurrenceQuery} query - The history reads.
   */
  constructor(
    @InjectRepository(TransferSchedule) schedules: Repository<TransferSchedule>,
      scheduleQuery: TransferScheduleQuery,
      query: TransferOccurrenceQuery,
  ) {
    this.schedules = schedules;
    this.scheduleQuery = scheduleQuery;
    this.query = query;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} scheduleId - The schedule id.
   * @param {unknown} rawPage - The raw `page` query value.
   * @returns {Promise<TransferOccurrenceListResponse>} The recorded occurrences, newest first.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {BadRequestException} For an invalid page.
   */
  async list(owner: OwnerContext, scheduleId: number, rawPage: unknown): Promise<TransferOccurrenceListResponse> {
    await assertScheduleOwned(this.scheduleQuery, owner, scheduleId);

    const page = parsePage(rawPage);
    const [rows, total] = await this.query.page(scheduleId, page, OCCURRENCES_PER_PAGE);
    const transferIds = rows.map((row) => row.transferId).filter((id): id is number => id !== null);
    const sources = await this.query.sourceAccounts(owner, transferIds);

    return {
      occurrences: rows.map((row) => serializeOccurrence(row, row.transferId === null ? null : sources.get(row.transferId) ?? null)),
      pagination: buildPagination(page, OCCURRENCES_PER_PAGE, total),
    };
  }

  /**
   * Records one nominal occurrence as `skipped`, turning a `failed` row of its period into it.
   * Skipping the same date again changes nothing.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} scheduleId - The schedule id.
   * @param {string} nominal - The raw `:nominalDate`.
   * @returns {Promise<TransferOccurrenceResponse>} The skipped occurrence.
   * @throws {NotFoundException} The uniform 404 for the schedule or an invalid date.
   * @throws {UnprocessableEntityException} 422 `INVALID_OCCURRENCE`.
   * @throws {ConflictException} 409 `SCHEDULE_STOPPED`, `OCCURRENCE_ALREADY_RECORDED` or `CONCURRENT_UPDATE`.
   */
  async skip(owner: OwnerContext, scheduleId: number, nominal: string): Promise<TransferOccurrenceResponse> {
    return this.#write(owner, scheduleId, nominal, async (manager, schedule) => {
      const occurrence = skippableOccurrence(schedule, nominal, todayUtc(new Date()));

      if (!occurrence) {
        throw invalidOccurrence();
      }

      this.#assertNotStopped(schedule);

      return serializeOccurrence(await this.#record(manager, schedule, occurrence));
    });
  }

  /**
   * Removes a `skipped` row whose nominal date is today or later.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} scheduleId - The schedule id.
   * @param {string} nominal - The raw `:nominalDate`.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 for the schedule or an invalid date.
   * @throws {ConflictException} 409 `SCHEDULE_STOPPED`, `OCCURRENCE_NOT_SKIPPED` or `CONCURRENT_UPDATE`.
   */
  async unskip(owner: OwnerContext, scheduleId: number, nominal: string): Promise<void> {
    await this.#write(owner, scheduleId, nominal, async (manager, schedule) => {
      this.#assertNotStopped(schedule);
      const rows = manager.getRepository(TransferOccurrence);
      const row = await rows.findOneBy({ scheduleId, nominalDate: nominal });

      if (row?.state !== 'skipped' || nominal < todayUtc(new Date())) {
        throw occurrenceNotSkipped();
      }

      await rows.delete({ id: row.id });
      await manager.getRepository(TransferSchedule).update({ id: scheduleId }, { lastSweptOn: null });
    });
  }

  async #write<T>(
    owner: OwnerContext,
    scheduleId: number,
    nominal: string,
    work: (manager: EntityManager, schedule: TransferSchedule) => Promise<T>,
  ): Promise<T> {
    await assertScheduleOwned(this.scheduleQuery, owner, scheduleId);

    return mapDeadlock(() => this.schedules.manager.transaction(async (manager) => {
      const { schedule } = await lockSchedule(manager, owner, scheduleId);

      if (!isIsoDate(nominal)) {
        throw ownerNotFound();
      }

      return work(manager, schedule);
    }));
  }

  #assertNotStopped(schedule: TransferSchedule): void {
    if (schedule.status === 'stopped') {
      throw scheduleStopped();
    }
  }

  // Writes the period's `skipped` row. A `failed` row takes the current dates and keeps its attempts.
  async #record(manager: EntityManager, schedule: TransferSchedule, { nominal, effective }: Occurrence): Promise<TransferOccurrence> {
    const rows = manager.getRepository(TransferOccurrence);
    const periodKey = periodKeyOf(schedule.frequency, nominal);
    const row = await rows.findOneBy({ scheduleId: schedule.id, periodKey });

    if (row?.state === 'skipped' && row.nominalDate === nominal) {
      return row;
    }

    if (row && row.state !== 'failed') {
      throw occurrenceAlreadyRecorded();
    }

    const fields = { nominalDate: nominal, effectiveDate: effective, state: 'skipped' as const, reason: null };
    const next = row ? Object.assign(row, fields) : rows.create({ scheduleId: schedule.id, periodKey, ...fields, transferId: null });

    try {
      return await rows.save(next);
    } catch (error) {
      if (isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
        throw occurrenceAlreadyRecorded();
      }

      throw error;
    }
  }
}
