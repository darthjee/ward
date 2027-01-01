import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Not, type EntityManager, type Repository, type SelectQueryBuilder } from 'typeorm';
import type { OwnerScope } from '../../core/owner/owner-context.js';
import { accountOwnerWhere } from '../account-fields.js';
import { Account } from '../entities/account.entity.js';
import { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';

/**
 * The reads of transfer schedules, in their own fakeable class: unit and e2e specs fake it, the
 * MySQL integration spec covers the real SQL. A schedule has no owner columns, so every schedule
 * read is scoped by joining its **source** account.
 */
@Injectable()
export class TransferScheduleQuery {
  private readonly schedules: Repository<TransferSchedule>;
  private readonly occurrences: Repository<TransferOccurrence>;
  private readonly accounts: Repository<Account>;

  /**
   * @param {Repository<TransferSchedule>} schedules - The schedule repository.
   * @param {Repository<TransferOccurrence>} occurrences - The occurrence repository.
   * @param {Repository<Account>} accounts - The account repository.
   */
  constructor(
    @InjectRepository(TransferSchedule) schedules: Repository<TransferSchedule>,
    @InjectRepository(TransferOccurrence) occurrences: Repository<TransferOccurrence>,
    @InjectRepository(Account) accounts: Repository<Account>,
  ) {
    this.schedules = schedules;
    this.occurrences = occurrences;
    this.accounts = accounts;
  }

  /**
   * @param {OwnerScope} owner - The data owner scope.
   * @param {number} page - The page, from 1.
   * @param {number} perPage - Rows per page.
   * @returns {Promise<[TransferSchedule[], number]>} The page, sorted by status (`active`,
   *   `paused`, `stopped`: their alphabetical order) then id, and the owner's total.
   */
  async page(owner: OwnerScope, page: number, perPage: number): Promise<[TransferSchedule[], number]> {
    return this.#owned(owner)
      .orderBy('schedule.status', 'ASC')
      .addOrderBy('schedule.id', 'ASC')
      .offset((page - 1) * perPage)
      .limit(perPage)
      .getManyAndCount();
  }

  /**
   * @param {OwnerScope} owner - The data owner scope.
   * @param {number} id - The schedule id.
   * @returns {Promise<TransferSchedule | null>} The owner's schedule, or `null`.
   */
  async findOwned(owner: OwnerScope, id: number): Promise<TransferSchedule | null> {
    return this.#owned(owner).andWhere('schedule.id = :id', { id }).getOne();
  }

  /**
   * @param {OwnerScope} owner - The data owner scope.
   * @param {EntityManager} [manager] - A transactional manager, when inside one.
   * @returns {Promise<number>} The owner's schedules that are not `stopped`.
   */
  async countOpen(owner: OwnerScope, manager?: EntityManager): Promise<number> {
    return this.#owned(owner, manager).andWhere({ status: Not('stopped') }).getCount();
  }

  /**
   * @param {OwnerScope} owner - The data owner scope.
   * @param {number[]} ids - Account ids (repeats allowed).
   * @returns {Promise<Map<number, Account>>} The owner's accounts among them, in one query.
   */
  async accountsById(owner: OwnerScope, ids: number[]): Promise<Map<number, Account>> {
    if (ids.length === 0) {
      return new Map();
    }

    const accounts = await this.accounts.find({ where: { ...accountOwnerWhere(owner), id: In([...new Set(ids)]) } });

    return new Map(accounts.map((account) => [account.id, account]));
  }

  /**
   * @param {number[]} scheduleIds - Ids of schedules already scoped to their owner.
   * @param {string} since - The earliest nominal date wanted.
   * @returns {Promise<TransferOccurrence[]>} Their occurrence rows from that date on, in one query.
   */
  async periodRows(scheduleIds: number[], since: string): Promise<TransferOccurrence[]> {
    if (scheduleIds.length === 0) {
      return [];
    }

    return this.occurrences.find({ where: { scheduleId: In(scheduleIds), nominalDate: MoreThanOrEqual(since) } });
  }

  #owned(owner: OwnerScope, manager?: EntityManager): SelectQueryBuilder<TransferSchedule> {
    const repository = manager ? manager.getRepository(TransferSchedule) : this.schedules;
    const condition = owner.kind === 'user'
      ? 'source.userId = :ownerId AND source.organizationId IS NULL'
      : 'source.userId IS NULL AND source.organizationId = :ownerId';

    return repository.createQueryBuilder('schedule')
      .innerJoin(Account, 'source', 'source.id = schedule.sourceAccountId')
      .where(condition, { ownerId: owner.kind === 'user' ? owner.userId : owner.organizationId });
  }
}
