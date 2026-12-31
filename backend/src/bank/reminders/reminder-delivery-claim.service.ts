import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import { isInWindow, type ReminderOccurrence } from './reminder-eligibility.js';
import { ReminderDelivery, type ReminderDeliveryError } from '../entities/reminder-delivery.entity.js';
import { ReminderPreference } from '../entities/reminder-preference.entity.js';
import { todayUtc } from '../ledger-date.js';
import { isMysqlError, MYSQL_DUPLICATE_ENTRY } from '../mysql-errors.js';

/** How long a `sending` row is left alone before another sweep may take it over. */
export const LEASE_MS = 30 * 60 * 1000;

/** Most attempts one occurrence gets. */
export const MAX_ATTEMPTS = 3;

/** A reserved send: the delivery row and the attempt that owns it. */
export interface DeliveryClaim {
  deliveryId: number;
  attemptCount: number;
}

/**
 * Reserves and records sends in `bank_reminder_deliveries` (see
 * `docs/agents/specs/bill-reminders/delivery.md`, *Claiming*). The database is the only guard:
 * there is no in-memory lock or set.
 */
@Injectable()
export class ReminderDeliveryClaimService {
  private readonly preferences: Repository<ReminderPreference>;
  private readonly deliveries: Repository<ReminderDelivery>;

  /**
   * @param {Repository<ReminderPreference>} preferences - The preference repository.
   * @param {Repository<ReminderDelivery>} deliveries - The delivery repository.
   */
  constructor(
    @InjectRepository(ReminderPreference) preferences: Repository<ReminderPreference>,
    @InjectRepository(ReminderDelivery) deliveries: Repository<ReminderDelivery>,
  ) {
    this.preferences = preferences;
    this.deliveries = deliveries;
  }

  /**
   * Claims one occurrence in a short transaction, committed before the caller sends.
   * @param {number} userId - The personal owner.
   * @param {ReminderOccurrence} occurrence - The eligible occurrence.
   * @param {Date} now - The current instant.
   * @returns {Promise<DeliveryClaim | null>} The claim, or `null` when nothing must be sent.
   */
  async claim(userId: number, occurrence: ReminderOccurrence, now: Date): Promise<DeliveryClaim | null> {
    try {
      return await this.preferences.manager.transaction((manager) => this.#claimIn(manager, userId, occurrence, now));
    } catch (error) {
      // Another sweep inserted the row first: it owns the send.
      if (isMysqlError(error, MYSQL_DUPLICATE_ENTRY)) {
        return null;
      }
      throw error;
    }
  }

  /**
   * @param {DeliveryClaim} claim - The claim that sent the mail.
   * @param {Date} now - The current instant.
   * @returns {Promise<void>} Records it as `sent`, unless the claim was taken over meanwhile.
   */
  async markSent(claim: DeliveryClaim, now: Date): Promise<void> {
    await this.#finish(claim, { status: 'sent', sentAt: now });
  }

  /**
   * @param {DeliveryClaim} claim - The claim whose send failed.
   * @param {ReminderDeliveryError} code - Why it failed.
   * @param {Date} now - The current instant.
   * @returns {Promise<void>} Records it as `failed`, unless the claim was taken over meanwhile.
   */
  async markFailed(claim: DeliveryClaim, code: ReminderDeliveryError, now: Date): Promise<void> {
    await this.#finish(claim, { status: 'failed', failedAt: now, lastErrorCode: code });
  }

  async #finish(claim: DeliveryClaim, fields: Partial<ReminderDelivery>): Promise<void> {
    await this.deliveries.update({ id: claim.deliveryId, status: 'sending', attemptCount: claim.attemptCount }, fields);
  }

  async #claimIn(manager: EntityManager, userId: number, occurrence: ReminderOccurrence, now: Date): Promise<DeliveryClaim | null> {
    const preference = await manager.getRepository(ReminderPreference)
      .findOne({ where: { userId }, lock: { mode: 'pessimistic_write' } });

    if (!preference?.enabled || !isInWindow(occurrence.nominalDate, todayUtc(now), preference.leadDays)) {
      return null;
    }

    const repository = manager.getRepository(ReminderDelivery);
    const { kind, sourceAccountId, sourceBillId, nominalDate } = occurrence;
    const identity = { userId, kind, sourceAccountId, sourceBillId, nominalDate };
    const row = await repository.findOne({ where: identity });

    if (row) {
      return this.#retake(repository, row, now);
    }

    const created = await repository.save(repository.create({
      ...identity,
      leadDays: preference.leadDays,
      status: 'sending',
      attemptCount: 1,
      sendingStartedAt: now,
      sentAt: null,
      failedAt: null,
      lastErrorCode: null,
    }));

    return { deliveryId: created.id, attemptCount: 1 };
  }

  async #retake(repository: Repository<ReminderDelivery>, row: ReminderDelivery, now: Date): Promise<DeliveryClaim | null> {
    if (!this.#isDue(row, now)) {
      return null;
    }

    if (row.attemptCount >= MAX_ATTEMPTS) {
      // A failed row is final; a stale lease with no attempt left becomes failed.
      if (row.status === 'sending') {
        await repository.update({ id: row.id }, { status: 'failed', failedAt: now, lastErrorCode: 'lease_expired' });
      }
      return null;
    }

    const attemptCount = row.attemptCount + 1;
    await repository.update(
      { id: row.id },
      { status: 'sending', attemptCount, sendingStartedAt: now, failedAt: null, lastErrorCode: null },
    );

    return { deliveryId: row.id, attemptCount };
  }

  // A failure waits for the next UTC day; a `sending` row waits for its lease to expire.
  #isDue(row: ReminderDelivery, now: Date): boolean {
    if (row.status === 'failed') {
      return row.failedAt === null || todayUtc(row.failedAt) < todayUtc(now);
    }

    return row.status === 'sending' &&
      (row.sendingStartedAt === null || now.getTime() - row.sendingStartedAt.getTime() >= LEASE_MS);
  }
}
