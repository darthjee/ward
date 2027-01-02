import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';
import { ownerNotFound } from '../../core/validation/parse-id.js';
import { formatAmount, parseAmount } from '../currency.js';
import { ReminderNotification } from '../entities/reminder-notification.entity.js';
import { buildPagination, REMINDER_NOTIFICATIONS_PER_PAGE, type Pagination } from '../pagination.js';

/** The public view of an inbox item: never the owner, the source ids or timestamps. */
export interface ReminderNotificationResponse {
  id: number;
  bill_name: string;
  account_name: string;
  nominal_date: string;
  amount: string | null;
  currency: string;
  read: boolean;
}

/** One page of the inbox. */
export interface ReminderNotificationListResponse {
  notifications: ReminderNotificationResponse[];
  pagination: Pagination;
}

/**
 * A personal user's in-app reminder inbox (lazy `BankModule`). It reads neither the preference
 * nor the mail config: the inbox is always readable.
 */
@Injectable()
export class ReminderNotificationService {
  private readonly repository: Repository<ReminderNotification>;

  /**
   * @param {Repository<ReminderNotification>} repository - The notification repository.
   */
  constructor(@InjectRepository(ReminderNotification) repository: Repository<ReminderNotification>) {
    this.repository = repository;
  }

  /**
   * @param {number} userId - The personal owner.
   * @param {number} page - The requested page (may be past the last page).
   * @returns {Promise<ReminderNotificationListResponse>} The page, newest first, read and unread
   *   together.
   */
  async list(userId: number, page: number): Promise<ReminderNotificationListResponse> {
    const [rows, total] = await this.repository.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * REMINDER_NOTIFICATIONS_PER_PAGE,
      take: REMINDER_NOTIFICATIONS_PER_PAGE,
    });

    return {
      notifications: rows.map((row) => this.#present(row)),
      pagination: buildPagination(page, REMINDER_NOTIFICATIONS_PER_PAGE, total),
    };
  }

  /**
   * Marks an item read. Idempotent: only `read_at` is written, and only while it is empty.
   * @param {number} userId - The personal owner.
   * @param {number} id - The item.
   * @returns {Promise<ReminderNotificationResponse>} The item, read.
   * @throws {NotFoundException} The uniform 404 for a missing or another user's item.
   */
  async markRead(userId: number, id: number): Promise<ReminderNotificationResponse> {
    const row = await this.repository.findOneBy({ id, userId });

    if (!row) {
      throw ownerNotFound();
    }

    if (!row.readAt) {
      await this.repository.update({ id, userId, readAt: IsNull() }, { readAt: new Date() });
    }

    return { ...this.#present(row), read: true };
  }

  #present(row: ReminderNotification): ReminderNotificationResponse {
    return {
      id: row.id,
      bill_name: row.billName,
      account_name: row.accountName,
      nominal_date: row.nominalDate,
      amount: this.#presentAmount(row.amount, row.currency),
      currency: row.currency,
      read: row.readAt !== null,
    };
  }

  // The column holds four decimals (`"99.9000"`), which `parseAmount` rejects until the
  // trailing fraction zeros are gone. Never goes through `Number`.
  #presentAmount(amount: string | null, currency: string): string | null {
    if (amount === null) {
      return null;
    }

    const trimmed = amount.includes('.') ? amount.replace(/0+$/, '').replace(/\.$/, '') : amount;

    return formatAmount(parseAmount(trimmed, currency), currency);
  }
}
