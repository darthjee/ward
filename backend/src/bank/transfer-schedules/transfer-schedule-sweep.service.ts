import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, type FindOptionsWhere, type Repository } from 'typeorm';
import type { OwnerScope } from '../../core/owner/owner-context.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { todayUtc } from '../ledger-date.js';
import type { ScheduleSweepOutcome } from './schedule-sweep-failure.js';
import { ScheduleSweepWriter } from './schedule-sweep.writer.js';

/** Injection token of the sweep's clock, a `() => Date`. */
export const TRANSFER_SWEEP_CLOCK = 'TRANSFER_SWEEP_CLOCK';

/** Most schedules one call handles. */
export const SCHEDULE_LIMIT = 100;
/** How long one call keeps starting schedules. */
export const TIME_BUDGET_MS = 60_000;

/** The sweep's response: counts only. */
export interface TransferSweepCounts {
  processed: number;
  generated: number;
  suppressed: number;
  failed: number;
  has_more: boolean;
}

/** What one call did: the response and, apart from it, whose data it wrote. */
export interface TransferSweepRun {
  counts: TransferSweepCounts;
  /** The distinct owners of the occurrence rows written. */
  owners: OwnerScope[];
}

/**
 * One bounded sweep of the transfer schedules (lazy `BankModule`, see
 * `docs/agents/specs/recurring-transfers/execution.md`, *Batching*): the `active` schedules not
 * yet swept today, one at a time. It acts for no user.
 */
@Injectable()
export class TransferScheduleSweepService {
  private readonly schedules: Repository<TransferSchedule>;
  private readonly writer: ScheduleSweepWriter;
  private readonly clock: () => Date;

  /**
   * @param {Repository<TransferSchedule>} schedules - The schedule repository.
   * @param {ScheduleSweepWriter} writer - Handles one schedule.
   * @param {() => Date} clock - The current instant.
   */
  constructor(
    @InjectRepository(TransferSchedule) schedules: Repository<TransferSchedule>,
      writer: ScheduleSweepWriter,
    @Inject(TRANSFER_SWEEP_CLOCK) clock: () => Date,
  ) {
    this.schedules = schedules;
    this.writer = writer;
    this.clock = clock;
  }

  /**
   * @returns {Promise<TransferSweepRun>} What this call did; `has_more` while `active` schedules
   *   remain unswept today.
   */
  async sweep(): Promise<TransferSweepRun> {
    const startedAt = this.clock();
    // The call's start fixes "today" for every schedule.
    const today = todayUtc(startedAt);
    const counts: TransferSweepCounts = { processed: 0, generated: 0, suppressed: 0, failed: 0, has_more: false };
    const owners = new Map<string, OwnerScope>();
    const unswept = this.#unswept(today);

    for (const { id } of await this.#batch(unswept)) {
      if (this.clock().getTime() - startedAt.getTime() >= TIME_BUDGET_MS) {
        break;
      }

      this.#tally(counts, owners, await this.writer.sweep(id, today));
    }

    counts.has_more = await this.schedules.count({ where: unswept }) > 0;

    return { counts, owners: [...owners.values()] };
  }

  #unswept(today: string): FindOptionsWhere<TransferSchedule>[] {
    return [{ status: 'active', lastSweptOn: IsNull() }, { status: 'active', lastSweptOn: LessThan(today) }];
  }

  // MySQL sorts NULLs first ascending: never-swept schedules come first.
  async #batch(where: FindOptionsWhere<TransferSchedule>[]): Promise<TransferSchedule[]> {
    return this.schedules.find({
      select: { id: true, lastSweptOn: true },
      where,
      order: { lastSweptOn: 'ASC', id: 'ASC' },
      take: SCHEDULE_LIMIT,
    });
  }

  #tally(counts: TransferSweepCounts, owners: Map<string, OwnerScope>, { result, marked, owner }: ScheduleSweepOutcome): void {
    counts.processed += marked ? 1 : 0;

    if (result !== 'nothing_due' && result !== 'not_marked') {
      counts[result] += 1;
    }

    if (owner) {
      owners.set(JSON.stringify(owner), owner);
    }
  }
}
