import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, type FindOptionsWhere, type Repository } from 'typeorm';
import { ReminderDeliveryClaimService } from './reminder-delivery-claim.service.js';
import { eligibleOccurrences, reminderRange, type ReminderOccurrence } from './reminder-eligibility.js';
import { ReminderInAppDeliveryService } from './reminder-in-app-delivery.service.js';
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
/** Most email send attempts one call starts. */
export const ATTEMPT_LIMIT = 500;
/** Most in-app items one call creates or fails to create. */
export const IN_APP_LIMIT = 500;
/** How long one call keeps starting deliveries. */
export const TIME_BUDGET_MS = 60_000;

/** The sweep's response: counts only. */
export interface ReminderSweepResult {
  processed: number;
  sent: number;
  failed: number;
  skipped_mail_disabled: boolean;
  has_more: boolean;
  in_app_created: number;
  in_app_failed: number;
}

/** The state of one call. */
interface SweepRun {
  /** The call's start: it fixes "today" and is the mark it leaves. */
  startedAt: Date;
  attempts: number;
  result: ReminderSweepResult;
}

/**
 * One bounded reminder sweep (see `docs/agents/specs/bill-reminders/delivery.md` and
 * `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/delivery.md`): the
 * preferences with a channel to serve and not yet swept today, one owner at a time and one
 * delivery at a time, in-app before email.
 */
@Injectable()
export class ReminderSweepService {
  private readonly preferences: Repository<ReminderPreference>;
  private readonly calendar: CalendarService;
  private readonly claims: ReminderDeliveryClaimService;
  private readonly inApp: ReminderInAppDeliveryService;
  private readonly mailer: ReminderMailer;
  private readonly mailConfig: MailConfig;
  private readonly logger: LoggerService;
  private readonly clock: () => Date;

  /**
   * @param {Repository<ReminderPreference>} preferences - The preference repository.
   * @param {CalendarService} calendar - The only source of occurrences.
   * @param {ReminderDeliveryClaimService} claims - Reserves and records the sends.
   * @param {ReminderInAppDeliveryService} inApp - Creates one in-app item.
   * @param {ReminderMailer} mailer - Sends one reminder.
   * @param {MailConfig} mailConfig - Whether email is enabled.
   * @param {LoggerService} logger - The Core logger (ids and fixed codes only).
   * @param {() => Date} clock - The current instant.
   */
  constructor(
    @InjectRepository(ReminderPreference) preferences: Repository<ReminderPreference>,
      calendar: CalendarService,
      claims: ReminderDeliveryClaimService,
      inApp: ReminderInAppDeliveryService,
      mailer: ReminderMailer,
    @Inject(MAIL_CONFIG) mailConfig: MailConfig,
      logger: LoggerService,
    @Inject(REMINDER_CLOCK) clock: () => Date,
  ) {
    this.preferences = preferences;
    this.calendar = calendar;
    this.claims = claims;
    this.inApp = inApp;
    this.mailer = mailer;
    this.mailConfig = mailConfig;
    this.logger = logger;
    this.clock = clock;
  }

  /**
   * @returns {Promise<ReminderSweepResult>} What this call did; `has_more` while preferences with
   *   a channel to serve remain unswept today.
   */
  async sweep(): Promise<ReminderSweepResult> {
    const run: SweepRun = {
      startedAt: this.clock(),
      attempts: 0,
      result: {
        processed: 0, sent: 0, failed: 0, skipped_mail_disabled: !this.mailConfig.enabled, has_more: false,
        in_app_created: 0, in_app_failed: 0,
      },
    };
    const unswept = this.#unswept(run.startedAt);
    // MySQL sorts NULLs first ascending: never-swept owners come first.
    const owners = await this.preferences.find({ where: unswept, order: { lastSweptAt: 'ASC', id: 'ASC' }, take: OWNER_LIMIT });

    for (const owner of owners) {
      if (this.#exhausted(run)) {
        break;
      }
      await this.#handle(owner, run);
    }

    run.result.has_more = await this.preferences.count({ where: unswept }) > 0;

    return run.result;
  }

  // Preferences not swept today with a channel to serve: email only counts while it is enabled.
  #unswept(now: Date): FindOptionsWhere<ReminderPreference>[] {
    const startOfDay = new Date(`${todayUtc(now)}T00:00:00Z`);
    const channels: FindOptionsWhere<ReminderPreference>[] = this.mailConfig.enabled
      ? [{ inAppEnabled: true }, { enabled: true }]
      : [{ inAppEnabled: true }];

    return channels.flatMap((channel) => [
      { ...channel, lastSweptAt: IsNull() },
      { ...channel, lastSweptAt: LessThan(startOfDay) },
    ]);
  }

  #timedOut({ startedAt }: SweepRun): boolean {
    return this.clock().getTime() - startedAt.getTime() >= TIME_BUDGET_MS;
  }

  #emailCutOff(run: SweepRun): boolean {
    return run.attempts >= ATTEMPT_LIMIT || this.#timedOut(run);
  }

  #inAppCutOff(run: SweepRun): boolean {
    return run.result.in_app_created + run.result.in_app_failed >= IN_APP_LIMIT || this.#timedOut(run);
  }

  // No channel the call could serve has budget left.
  #exhausted(run: SweepRun): boolean {
    return this.#inAppCutOff(run) && (!this.mailConfig.enabled || this.#emailCutOff(run));
  }

  // An owner cut off in any of its channels stays unmarked.
  async #handle(owner: ReminderPreference, run: SweepRun): Promise<void> {
    let finished = true;

    try {
      const occurrences = await this.#occurrences(owner, run.startedAt);

      if (owner.inAppEnabled) {
        finished = await this.#inAppPass(owner.userId, occurrences, run);
      }
      if (owner.enabled && this.mailConfig.enabled) {
        finished = await this.#emailPass(owner.userId, occurrences, run) && finished;
      }
    } catch {
      // Never the error's message: it may name a bill or an address.
      this.logger.error('reminder sweep failed for owner', {
        context: 'ReminderSweepService', userId: owner.userId, errorCode: 'owner_sweep_failed',
      });
    }

    if (finished) {
      await this.#mark(owner, run);
    }
  }

  // `false` when a limit cut the pass off.
  async #inAppPass(userId: number, occurrences: ReminderOccurrence[], run: SweepRun): Promise<boolean> {
    for (const occurrence of occurrences) {
      if (this.#inAppCutOff(run)) {
        return false;
      }
      await this.#notify(userId, occurrence, run);
    }

    return true;
  }

  async #emailPass(userId: number, occurrences: ReminderOccurrence[], run: SweepRun): Promise<boolean> {
    for (const occurrence of occurrences) {
      if (this.#emailCutOff(run)) {
        return false;
      }
      await this.#remind(userId, occurrence, run);
    }

    return true;
  }

  // A failure leaves no row: a later sweep tries again.
  async #notify(userId: number, occurrence: ReminderOccurrence, run: SweepRun): Promise<void> {
    try {
      if (await this.inApp.deliver(userId, occurrence, this.clock()) !== null) {
        run.result.in_app_created += 1;
      }
    } catch {
      run.result.in_app_failed += 1;
      this.logger.warn('in-app reminder delivery failed', {
        context: 'ReminderSweepService', userId, errorCode: 'in_app_delivery_failed',
      });
    }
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
  async #mark({ id, enabled, inAppEnabled, leadDays }: ReminderPreference, run: SweepRun): Promise<void> {
    // Whole seconds: MySQL would round the fraction up, possibly into the next day.
    const lastSweptAt = new Date(Math.floor(run.startedAt.getTime() / 1000) * 1000);
    const { affected } = await this.preferences.update({ id, enabled, inAppEnabled, leadDays }, { lastSweptAt });

    run.result.processed += affected ?? 0;
  }
}
