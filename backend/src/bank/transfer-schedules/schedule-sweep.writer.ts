import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type EntityManager, type Repository } from 'typeorm';
import { blockedReason } from './schedule-account-eligibility.js';
import { dueOccurrence, periodKeyOf } from './schedule-recurrence.js';
import {
  awaitsSweep,
  lockSweptSchedule,
  markOnly,
  markSwept,
  nothingRecorded,
  ownerScopeOf,
  recordFailure,
  saveOccurrence,
  seenSchedule,
  type ScheduleSweepOutcome,
  type SeenSchedule,
} from './schedule-sweep-failure.js';
import { LoggerService } from '../../core/logging/logger.service.js';
import { Account } from '../entities/account.entity.js';
import { TransferOccurrence } from '../entities/transfer-occurrence.entity.js';
import { TransferSchedule } from '../entities/transfer-schedule.entity.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY, MYSQL_LOCK_DEADLOCK, MYSQL_LOCK_WAIT_TIMEOUT } from '../mysql-errors.js';
import { addDays, type Occurrence } from '../occurrence-generator.js';
import { lockTransferAccounts, type LockedTransferAccounts } from '../transfers/transfer-locks.js';
import { TransferWriter } from '../transfers/transfer.writer.js';

// A due occurrence is effective at most 3 days ago, and its nominal date at most 2 days (a
// weekend) before that.
const OLDEST_NOMINAL_DAYS = 5;

/** What the main transaction learnt before it failed. */
interface Attempt {
  due: { occurrence: Occurrence; seen: SeenSchedule } | null;
}

/**
 * Handles one schedule of the sweep (lazy `BankModule`, see
 * `docs/agents/specs/recurring-transfers/execution.md`, *Generating one occurrence*): one
 * transaction that locks the schedule, then the accounts, and commits the pair, the occurrence
 * row and the mark together. Logs hold the schedule id and a fixed code only.
 */
@Injectable()
export class ScheduleSweepWriter {
  private readonly schedules: Repository<TransferSchedule>;
  private readonly writer: TransferWriter;
  private readonly logger: LoggerService;

  /**
   * @param {Repository<TransferSchedule>} schedules - The schedule repository (its manager opens the transactions).
   * @param {TransferWriter} writer - The only writer of transfer pairs.
   * @param {LoggerService} logger - The Core logger.
   */
  constructor(
    @InjectRepository(TransferSchedule) schedules: Repository<TransferSchedule>,
      writer: TransferWriter,
      logger: LoggerService,
  ) {
    this.schedules = schedules;
    this.writer = writer;
    this.logger = logger;
  }

  /**
   * Never rejects: a schedule's error is recorded or logged, so it does not stop the sweep.
   * @param {number} scheduleId - The schedule id.
   * @param {string} today - Today (UTC).
   * @returns {Promise<ScheduleSweepOutcome>} What this call committed.
   */
  async sweep(scheduleId: number, today: string): Promise<ScheduleSweepOutcome> {
    const attempt: Attempt = { due: null };

    try {
      return await this.#transaction((manager) => this.#generate(manager, scheduleId, today, attempt));
    } catch (error) {
      return this.#recover(scheduleId, today, attempt, error);
    }
  }

  async #transaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.schedules.manager.transaction(work);
  }

  async #generate(manager: EntityManager, id: number, today: string, attempt: Attempt): Promise<ScheduleSweepOutcome> {
    const schedule = await lockSweptSchedule(manager, id);

    if (!awaitsSweep(schedule, today)) {
      return nothingRecorded(false);
    }

    const rows = await this.#recentRows(manager, schedule, today);
    const occurrence = dueOccurrence(schedule, rows, today);

    if (!occurrence) {
      await markSwept(manager, id, today);

      return nothingRecorded(true);
    }

    attempt.due = { occurrence, seen: seenSchedule(schedule, rows) };

    return this.#record(manager, schedule, occurrence, await this.#lockRow(manager, schedule, rows, occurrence), today);
  }

  // Only the periods the late window can touch.
  async #recentRows(manager: EntityManager, { id, frequency }: TransferSchedule, today: string): Promise<TransferOccurrence[]> {
    const periods = [addDays(today, -OLDEST_NOMINAL_DAYS), today].map((date) => periodKeyOf(frequency, date));

    return manager.getRepository(TransferOccurrence).find({ where: { scheduleId: id, periodKey: In([...new Set(periods)]) } });
  }

  // Locked only when it exists: a locking read of a missing row would take a gap lock.
  async #lockRow(
    manager: EntityManager,
    { frequency }: TransferSchedule,
    rows: TransferOccurrence[],
    { nominal }: Occurrence,
  ): Promise<TransferOccurrence | null> {
    const periodKey = periodKeyOf(frequency, nominal);
    const existing = rows.find((row) => row.periodKey === periodKey);

    if (!existing) {
      return null;
    }

    return manager.getRepository(TransferOccurrence).findOne({ where: { id: existing.id }, lock: { mode: 'pessimistic_write' } });
  }

  async #record(
    manager: EntityManager,
    schedule: TransferSchedule,
    { nominal, effective }: Occurrence,
    row: TransferOccurrence | null,
    today: string,
  ): Promise<ScheduleSweepOutcome> {
    const source = await manager.getRepository(Account).findOne({ where: { id: schedule.sourceAccountId } });
    const owner = ownerScopeOf(source);
    const accounts: LockedTransferAccounts = owner
      ? await lockTransferAccounts(manager, owner, schedule.sourceAccountId, schedule.destinationAccountId)
      : { source: null, destination: null };
    const reason = blockedReason(schedule, accounts.source, accounts.destination);
    const result = reason ? 'suppressed' : 'generated';
    const transferId = reason ? null : await this.#writePair(manager, schedule, accounts, effective);

    await saveOccurrence(manager, schedule, row, {
      nominalDate: nominal, effectiveDate: effective, state: result, reason, transferId,
    });
    await markSwept(manager, schedule.id, today);

    return { result, marked: true, owner };
  }

  // Only without a blocked reason, which means both accounts were read.
  async #writePair(
    manager: EntityManager,
    { amount, description, notes }: TransferSchedule,
    { source, destination }: LockedTransferAccounts,
    date: string,
  ): Promise<number> {
    const { transfer } = await this.writer.writePair(
      manager,
      { source: source!, destination: destination! },
      { amount, date, description, notes },
    );

    return transfer.id;
  }

  // Runs after the main transaction rolled back.
  async #recover(id: number, today: string, { due }: Attempt, error: unknown): Promise<ScheduleSweepOutcome> {
    if (isLockError(error)) {
      return this.#unmarked(id, 'schedule_locked');
    }

    try {
      if (due && isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
        return await this.#transaction((manager) => markOnly(manager, id, today, due.seen));
      }

      this.#log(id, 'schedule_sweep_failed');

      // Without a due occurrence there is no period to record.
      return due
        ? await this.#transaction((manager) => recordFailure(manager, id, due.occurrence, today, due.seen))
        : nothingRecorded(false);
    } catch (failure) {
      return this.#unmarked(id, isLockError(failure) ? 'schedule_locked' : 'failure_not_recorded');
    }
  }

  #unmarked(id: number, errorCode: string): ScheduleSweepOutcome {
    this.#log(id, errorCode);

    return nothingRecorded(false);
  }

  // Never the error's message: it may quote a description or an amount.
  #log(scheduleId: number, errorCode: string): void {
    this.logger.error('transfer sweep failed for schedule', { context: 'ScheduleSweepWriter', scheduleId, errorCode });
  }
}

function isLockError(error: unknown): boolean {
  return isMysqlError(error, MYSQL_LOCK_DEADLOCK) || isMysqlError(error, MYSQL_LOCK_WAIT_TIMEOUT);
}
