import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, type FindOptionsWhere, type Repository } from 'typeorm';
import { ReminderDeliveryClaimService } from './reminder-delivery-claim.service.js';
import { eligibleOccurrences, reminderRange, type ReminderOccurrence } from './reminder-eligibility.js';
import { ReminderMailer } from './reminder-mailer.js';
import { LoggerService } from '../../core/logging/logger.service.js';
import type { MailConfig } from '../../mail/mail.config.js';
import { MAIL_CONFIG } from '../../mail/mail.tokens.js';
import { CalendarService } from '../calendar/calendar.service.js';
import { ReminderPreference } from '../entities/reminder-preference.entity.js';
import { todayUtc } from '../ledger-date.js';

/** Injection token of the sweep's clock, a `() => Date`. */
export const REMINDER_CLOCK = 'REMINDER_CLOCK';

/** Most owners one call handles. */
export const OWNER_LIMIT = 100;
/** Most send attempts one call starts. */
export const ATTEMPT_LIMIT = 500;
/** How long one call keeps starting attempts. */
export const TIME_BUDGET_MS = 60_000;

/** The sweep's response: counts only. */
export interface ReminderSweepResult {
  processed: number;
  sent: number;
  failed: number;
  skipped_mail_disabled: boolean;
  has_more: boolean;
}

/** The state of one call. */
interface SweepRun {
  /** The call's start: it fixes "today" and is the mark it leaves. */
  startedAt: Date;
  attempts: number;
  result: ReminderSweepResult;
}

/**
 * One bounded reminder sweep (see `docs/agents/specs/bill-reminders/delivery.md`): the enabled
 * preferences not yet swept today, one owner at a time and one send at a time.
 */
@Injectable()
export class ReminderSweepService {
  private readonly preferences: Repository<ReminderPreference>;
  private readonly calendar: CalendarService;
  private readonly claims: ReminderDeliveryClaimService;
  private readonly mailer: ReminderMailer;
  private readonly mailConfig: MailConfig;
  private readonly logger: LoggerService;
  private readonly clock: () => Date;

  /**
   * @param {Repository<ReminderPreference>} preferences - The preference repository.
   * @param {CalendarService} calendar - The only source of occurrences.
   * @param {ReminderDeliveryClaimService} claims - Reserves and records the sends.
   * @param {ReminderMailer} mailer - Sends one reminder.
   * @param {MailConfig} mailConfig - Whether email is enabled.
   * @param {LoggerService} logger - The Core logger (ids and fixed codes only).
   * @param {() => Date} clock - The current instant.
   */
  constructor(
    @InjectRepository(ReminderPreference) preferences: Repository<ReminderPreference>,
      calendar: CalendarService,
      claims: ReminderDeliveryClaimService,
      mailer: ReminderMailer,
    @Inject(MAIL_CONFIG) mailConfig: MailConfig,
      logger: LoggerService,
    @Inject(REMINDER_CLOCK) clock: () => Date,
  ) {
    this.preferences = preferences;
    this.calendar = calendar;
    this.claims = claims;
    this.mailer = mailer;
    this.mailConfig = mailConfig;
    this.logger = logger;
    this.clock = clock;
  }

  /**
   * @returns {Promise<ReminderSweepResult>} What this call did; `has_more` while enabled
   *   preferences remain unswept today.
   */
  async sweep(): Promise<ReminderSweepResult> {
    const run: SweepRun = {
      startedAt: this.clock(),
      attempts: 0,
      result: { processed: 0, sent: 0, failed: 0, skipped_mail_disabled: !this.mailConfig.enabled, has_more: false },
    };

    if (!this.mailConfig.enabled) {
      return run.result;
    }

    const unswept = this.#unswept(run.startedAt);
    // MySQL sorts NULLs first ascending: never-swept owners come first.
    const owners = await this.preferences.find({ where: unswept, order: { lastSweptAt: 'ASC', id: 'ASC' }, take: OWNER_LIMIT });

    for (const owner of owners) {
      if (this.#exhausted(run) || !await this.#handle(owner, run)) {
        break;
      }
    }

    run.result.has_more = await this.preferences.count({ where: unswept }) > 0;

    return run.result;
  }

  #unswept(now: Date): FindOptionsWhere<ReminderPreference>[] {
    const startOfDay = new Date(`${todayUtc(now)}T00:00:00Z`);

    return [{ enabled: true, lastSweptAt: IsNull() }, { enabled: true, lastSweptAt: LessThan(startOfDay) }];
  }

  #exhausted({ attempts, startedAt }: SweepRun): boolean {
    return attempts >= ATTEMPT_LIMIT || this.clock().getTime() - startedAt.getTime() >= TIME_BUDGET_MS;
  }

  // `false` when a limit cut the owner off, which leaves it unmarked.
  async #handle(owner: ReminderPreference, run: SweepRun): Promise<boolean> {
    try {
      for (const occurrence of await this.#occurrences(owner, run.startedAt)) {
        if (this.#exhausted(run)) {
          return false;
        }
        await this.#remind(owner.userId, occurrence, run);
      }
    } catch {
      // Never the error's message: it may name a bill or an address.
      this.logger.error('reminder sweep failed for owner', {
        context: 'ReminderSweepService', userId: owner.userId, errorCode: 'owner_sweep_failed',
      });
    }

    await this.#mark(owner, run);

    return true;
  }

  async #occurrences({ userId, leadDays }: ReminderPreference, now: Date): Promise<ReminderOccurrence[]> {
    const today = todayUtc(now);
    const { occurrences } = await this.calendar.calendar({ kind: 'user', userId }, reminderRange(today, leadDays));

    return eligibleOccurrences(occurrences, today, leadDays);
  }

  async #remind(userId: number, occurrence: ReminderOccurrence, run: SweepRun): Promise<void> {
    const claim = await this.claims.claim(userId, occurrence, this.clock());

    if (!claim) {
      return;
    }

    run.attempts += 1;
    const errorCode = await this.mailer.send(userId, occurrence);

    if (errorCode === null) {
      run.result.sent += 1;
      await this.claims.markSent(claim, this.clock());
      return;
    }

    run.result.failed += 1;
    this.logger.warn('reminder delivery failed', {
      context: 'ReminderSweepService', userId, deliveryId: claim.deliveryId, status: 'failed', errorCode,
    });
    await this.claims.markFailed(claim, errorCode, this.clock());
  }

  // Only while the preference is as read: a PATCH during the sweep must be read again.
  async #mark({ id, leadDays }: ReminderPreference, run: SweepRun): Promise<void> {
    // Whole seconds: MySQL would round the fraction up, possibly into the next day.
    const lastSweptAt = new Date(Math.floor(run.startedAt.getTime() / 1000) * 1000);
    const { affected } = await this.preferences.update({ id, enabled: true, leadDays }, { lastSweptAt });

    run.result.processed += affected ?? 0;
  }
}
