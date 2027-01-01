import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { presentFields } from '../account-fields.js';
import { TransferSchedule, type TransferScheduleStatus } from '../entities/transfer-schedule.entity.js';
import { todayUtc } from '../ledger-date.js';
import { mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';
import type { UpdateTransferScheduleDto } from './dto/update-transfer-schedule.dto.js';
import { scheduleChanges } from './schedule-edit.js';
import { invalidSchedule } from './schedule-input.js';
import { assertScheduleOwned, lockSchedule, type LockedSchedule } from './schedule-lock.js';
import { scheduleStopped } from './transfer-schedule-conflicts.js';
import type { TransferScheduleResponse } from './transfer-schedule-response.js';
import { TransferSchedulePresenter } from './transfer-schedule.presenter.js';
import { TransferScheduleQuery } from './transfer-schedule.query.js';

/**
 * Edits, state changes and delete of transfer schedules (lazy `BankModule`). Every write checks
 * ownership ({@link assertScheduleOwned}), then is one transaction starting with
 * {@link lockSchedule}; a deadlock or lock timeout is 409. Generated pairs and occurrence rows are
 * never rewritten.
 */
@Injectable()
export class TransferScheduleLifecycleService {
  private readonly schedules: Repository<TransferSchedule>;
  private readonly presenter: TransferSchedulePresenter;
  private readonly query: TransferScheduleQuery;

  /**
   * @param {Repository<TransferSchedule>} schedules - The schedule repository (its manager opens the write transaction).
   * @param {TransferSchedulePresenter} presenter - The response builder.
   * @param {TransferScheduleQuery} query - The owner-scoped schedule lookup.
   */
  constructor(
    @InjectRepository(TransferSchedule) schedules: Repository<TransferSchedule>,
      presenter: TransferSchedulePresenter,
      query: TransferScheduleQuery,
  ) {
    this.schedules = schedules;
    this.presenter = presenter;
    this.query = query;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The schedule id.
   * @param {UpdateTransferScheduleDto} dto - The validated body.
   * @returns {Promise<TransferScheduleResponse>} The edited schedule.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {BadRequestException} For an empty body or an invalid field for this schedule.
   * @throws {UnprocessableEntityException} 422 on an account or currency rule.
   * @throws {ConflictException} 409 `SCHEDULE_STOPPED`, `ACCOUNT_ARCHIVED` or `CONCURRENT_UPDATE`.
   */
  async update(owner: OwnerContext, id: number, dto: UpdateTransferScheduleDto): Promise<TransferScheduleResponse> {
    if (presentFields(dto).length === 0) {
      throw invalidSchedule('at least one field is required');
    }

    const otherIds = [dto.source_account_id, dto.destination_account_id];

    return this.#write(owner, id, async (manager, { schedule, accounts }) => {
      Object.assign(schedule, scheduleChanges(schedule, dto, accounts, todayUtc(new Date())));

      return manager.getRepository(TransferSchedule).save(schedule);
    }, otherIds);
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The schedule id.
   * @returns {Promise<TransferScheduleResponse>} The paused schedule (unchanged when already paused).
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 `SCHEDULE_STOPPED` or `CONCURRENT_UPDATE`.
   */
  async pause(owner: OwnerContext, id: number): Promise<TransferScheduleResponse> {
    return this.#transition(owner, id, 'paused', {});
  }

  /**
   * Resumes a paused schedule: its floor becomes today, so nothing is backfilled.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The schedule id.
   * @returns {Promise<TransferScheduleResponse>} The active schedule (unchanged when already active).
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 `SCHEDULE_STOPPED` or `CONCURRENT_UPDATE`.
   */
  async resume(owner: OwnerContext, id: number): Promise<TransferScheduleResponse> {
    return this.#transition(owner, id, 'active', { eligibleFrom: todayUtc(new Date()), lastSweptOn: null });
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The schedule id.
   * @returns {Promise<TransferScheduleResponse>} The stopped schedule (unchanged when already stopped).
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 `CONCURRENT_UPDATE`.
   */
  async stop(owner: OwnerContext, id: number): Promise<TransferScheduleResponse> {
    return this.#transition(owner, id, 'stopped', {});
  }

  /**
   * Deletes the schedule and (by FK cascade) its occurrence rows; generated pairs stay.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The schedule id.
   * @returns {Promise<void>}
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   * @throws {ConflictException} 409 `CONCURRENT_UPDATE`.
   */
  async delete(owner: OwnerContext, id: number): Promise<void> {
    await assertScheduleOwned(this.query, owner, id);
    await mapDeadlock(() => this.schedules.manager.transaction(async (manager) => {
      await lockSchedule(manager, owner, id);
      await manager.getRepository(TransferSchedule).delete({ id });
    }));
  }

  // Moving to the current status is a no-op; only `stopped` is terminal.
  async #transition(
    owner: OwnerContext,
    id: number,
    status: TransferScheduleStatus,
    changes: Partial<TransferSchedule>,
  ): Promise<TransferScheduleResponse> {
    return this.#write(owner, id, async (manager, { schedule }) => {
      if (schedule.status === status) {
        return schedule;
      }

      if (schedule.status === 'stopped') {
        throw scheduleStopped();
      }

      Object.assign(schedule, changes, { status });

      return manager.getRepository(TransferSchedule).save(schedule);
    });
  }

  async #write(
    owner: OwnerContext,
    id: number,
    work: (manager: EntityManager, locked: LockedSchedule) => Promise<TransferSchedule>,
    otherAccountIds: Array<number | undefined> = [],
  ): Promise<TransferScheduleResponse> {
    await assertScheduleOwned(this.query, owner, id);

    const saved = await mapDeadlock(() => this.schedules.manager.transaction(async (manager) =>
      work(manager, await lockSchedule(manager, owner, id, otherAccountIds))));

    return this.presenter.presentOne(owner, saved);
  }
}
