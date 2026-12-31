import { Inject, Injectable } from '@nestjs/common';
import type { ReminderOccurrence } from './reminder-eligibility.js';
import { REMINDER_CONFIG, type ReminderConfig } from './reminder.config.js';
import { AuthService } from '../../auth/auth.service.js';
import { MailService } from '../../mail/mail.service.js';
import type { ReminderDeliveryError } from '../entities/reminder-delivery.entity.js';

/** The `bill-reminder` template's directory name. */
export const REMINDER_TEMPLATE = 'bill-reminder';

/**
 * Sends one reminder to the owner's current address. Never logs: the recipient and the bill
 * stay out of Bank's logs, and `redactRecipient` keeps the address out of Mail's.
 */
@Injectable()
export class ReminderMailer {
  private readonly auth: AuthService;
  private readonly mail: MailService;
  private readonly config: ReminderConfig;

  /**
   * @param {AuthService} auth - Supplies the recipient.
   * @param {MailService} mail - The only sender.
   * @param {ReminderConfig} config - Supplies the frontend base URL.
   */
  constructor(auth: AuthService, mail: MailService, @Inject(REMINDER_CONFIG) config: ReminderConfig) {
    this.auth = auth;
    this.mail = mail;
    this.config = config;
  }

  /**
   * @param {number} userId - The personal owner.
   * @param {ReminderOccurrence} occurrence - The claimed occurrence.
   * @returns {Promise<ReminderDeliveryError | null>} `null` once sent, otherwise why it was not.
   */
  async send(userId: number, occurrence: ReminderOccurrence): Promise<ReminderDeliveryError | null> {
    try {
      const recipient = await this.auth.findReminderRecipient(userId);

      if (!recipient) {
        return 'recipient_unavailable';
      }

      const { status } = await this.mail.sendEmailTemplate({
        to: recipient.email,
        template: REMINDER_TEMPLATE,
        variables: this.#variables(occurrence),
        redactRecipient: true,
      });

      return status === 'sent' ? null : 'mail_failed';
    } catch {
      return 'mail_failed';
    }
  }

  #variables({ billName, providerName, nominalDate, amount, currency }: ReminderOccurrence): Record<string, string> {
    return {
      billName,
      providerName,
      nominalDate,
      amount: amount ?? 'not set',
      currency,
      calendarUrl: `${this.config.frontendBaseUrl}/#/bank/calendar`,
    };
  }
}
