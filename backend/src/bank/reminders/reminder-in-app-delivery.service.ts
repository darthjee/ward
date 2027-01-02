import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { isInWindow, type ReminderOccurrence } from './reminder-eligibility.js';
import { ReminderNotification } from '../entities/reminder-notification.entity.js';
import { ReminderPreference } from '../entities/reminder-preference.entity.js';
import { todayUtc } from '../ledger-date.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY } from '../mysql-errors.js';

/**
 * Delivers in-app reminders into `bank_reminder_notifications` (see
 * `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/delivery.md`). The
 * insert **is** the delivery; the database is the only guard against duplicates.
 */
@Injectable()
export class ReminderInAppDeliveryService {
  private readonly preferences: Repository<ReminderPreference>;

  /**
   * @param {Repository<ReminderPreference>} preferences - The preference repository, whose
   *   manager also runs the notification insert.
   */
  constructor(@InjectRepository(ReminderPreference) preferences: Repository<ReminderPreference>) {
    this.preferences = preferences;
  }

  /**
   * Creates the item of one occurrence in a short transaction, under the preference lock.
   * @param {number} userId - The personal owner.
   * @param {ReminderOccurrence} occurrence - The eligible occurrence.
   * @param {Date} now - The current instant.
   * @returns {Promise<number | null>} The new notification's id, or `null` when nothing must be
   *   created (channel off, out of window or already delivered).
   */
  async deliver(userId: number, occurrence: ReminderOccurrence, now: Date): Promise<number | null> {
    try {
      return await this.preferences.manager.transaction((manager) => this.#deliverIn(manager, userId, occurrence, now));
    } catch (error) {
      // A concurrent sweep inserted the item first.
      if (isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
        return null;
      }
      throw error;
    }
  }

  async #deliverIn(manager: EntityManager, userId: number, occurrence: ReminderOccurrence, now: Date): Promise<number | null> {
    const preference = await manager.getRepository(ReminderPreference)
      .findOne({ where: { userId }, lock: { mode: 'pessimistic_write' } });

    if (!preference?.inAppEnabled || !isInWindow(occurrence.nominalDate, todayUtc(now), preference.leadDays)) {
      return null;
    }

    const repository = manager.getRepository(ReminderNotification);
    const { kind, sourceAccountId, sourceBillId, nominalDate, billName, providerName, amount, currency } = occurrence;
    const identity = { userId, kind, sourceAccountId, sourceBillId, nominalDate };

    if (await repository.findOne({ where: identity })) {
      return null;
    }

    const created = await repository.save(repository.create({
      ...identity, billName, accountName: providerName, amount, currency, readAt: null,
    }));

    return created.id;
  }
}
