import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { OwnerContext } from '../../core/owner/owner-context.js';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { todayUtc } from '../ledger-date.js';
import { buildPagination } from '../pagination.js';
import { mapDeadlock } from '../reconciliations/reconciliation-conflicts.js';
import { lockTransferAccounts } from '../transfers/transfer-locks.js';
import type { CreateTransferScheduleDto } from './dto/create-transfer-schedule.dto.js';
import { assertScheduleAccounts, resolvedAccount } from './schedule-account-validator.js';
import { createTerms, scheduleAmount, type ScheduleTerms } from './schedule-input.js';
import { transferScheduleLimit } from './transfer-schedule-conflicts.js';
import type { TransferScheduleListResponse, TransferScheduleResponse } from './transfer-schedule-response.js';
import { TransferSchedulePresenter } from './transfer-schedule.presenter.js';
import { TransferScheduleQuery } from './transfer-schedule.query.js';

/** Schedules per list page. */
export const SCHEDULES_PER_PAGE = 50;

/** Most non-`stopped` schedules one owner may have. */
export const MAX_OPEN_SCHEDULES = 100;

/** Creating and reading transfer schedules (lazy `BankModule`), scoped to the route's owner. */
@Injectable()
export class TransferScheduleService {
  private readonly schedules: Repository<TransferSchedule>;
  private readonly query: TransferScheduleQuery;
  private readonly presenter: TransferSchedulePresenter;

  /**
   * @param {Repository<TransferSchedule>} schedules - The schedule repository (its manager opens the write transaction).
   * @param {TransferScheduleQuery} query - The owner-scoped reads.
   * @param {TransferSchedulePresenter} presenter - The response builder.
   */
  constructor(
    @InjectRepository(TransferSchedule) schedules: Repository<TransferSchedule>,
      query: TransferScheduleQuery,
      presenter: TransferSchedulePresenter,
  ) {
    this.schedules = schedules;
    this.query = query;
    this.presenter = presenter;
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} page - The page, from 1.
   * @returns {Promise<TransferScheduleListResponse>} The owner's schedules of that page.
   */
  async list(owner: OwnerContext, page: number): Promise<TransferScheduleListResponse> {
    const [schedules, total] = await this.query.page(owner, page, SCHEDULES_PER_PAGE);

    return {
      transfer_schedules: await this.presenter.present(owner, schedules),
      pagination: buildPagination(page, SCHEDULES_PER_PAGE, total),
    };
  }

  /**
   * @param {OwnerContext} owner - The resolved owner.
   * @param {number} id - The schedule id.
   * @returns {Promise<TransferScheduleResponse>} The schedule.
   * @throws {NotFoundException} The uniform 404 when not owned by `owner`.
   */
  async find(owner: OwnerContext, id: number): Promise<TransferScheduleResponse> {
    const schedule = await this.query.findOwned(owner, id);

    if (!schedule) {
      throw ownerNotFound();
    }

    return this.presenter.presentOne(owner, schedule);
  }

  /**
   * Creates an `active` schedule whose floor is today. Both accounts are share-locked and
   * validated inside the create transaction.
   * @param {OwnerContext} owner - The resolved owner.
   * @param {CreateTransferScheduleDto} dto - The validated body.
   * @returns {Promise<TransferScheduleResponse>} The new schedule.
   * @throws {BadRequestException} For an invalid amount, `due_month` or `ends_on`.
   * @throws {UnprocessableEntityException} 422 on an account or currency rule.
   * @throws {ConflictException} 409 `ACCOUNT_ARCHIVED`, `TRANSFER_SCHEDULE_LIMIT` or `CONCURRENT_UPDATE`.
   */
  async create(owner: OwnerContext, dto: CreateTransferScheduleDto): Promise<TransferScheduleResponse> {
    const today = todayUtc(new Date());
    const terms = createTerms(dto, today);
    const saved = await mapDeadlock(() =>
      this.schedules.manager.transaction(async (manager) => this.#insert(manager, owner, dto, { terms, today })));

    return this.presenter.presentOne(owner, saved);
  }

  async #insert(
    manager: EntityManager,
    owner: OwnerContext,
    dto: CreateTransferScheduleDto,
    { terms, today }: { terms: ScheduleTerms; today: string },
  ): Promise<TransferSchedule> {
    const ids = { sourceAccountId: dto.source_account_id, destinationAccountId: dto.destination_account_id };
    const accounts = await lockTransferAccounts(manager, owner, ids.sourceAccountId, ids.destinationAccountId);
    const amount = scheduleAmount(dto.amount, resolvedAccount(accounts.source)?.currency ?? null);
    const { source } = assertScheduleAccounts(ids, accounts);

    if (await this.query.countOpen(owner, manager) >= MAX_OPEN_SCHEDULES) {
      throw transferScheduleLimit();
    }

    const repository = manager.getRepository(TransferSchedule);

    return repository.save(repository.create({
      ...ids,
      ...terms,
      amount,
      currency: source.currency,
      eligibleFrom: today,
      status: 'active',
      lastSweptOn: null,
    }));
  }
}
