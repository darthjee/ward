import type { Repository } from 'typeorm';
import { ReminderDelivery } from '../../../../src/bank/entities/reminder-delivery.entity.js';
import { ReminderNotification } from '../../../../src/bank/entities/reminder-notification.entity.js';
import { ReminderPreference } from '../../../../src/bank/entities/reminder-preference.entity.js';
import type { OccurrenceResponse } from '../../../../src/bank/occurrence-response.js';
import { ReminderDeliveryClaimService } from '../../../../src/bank/reminders/reminder-delivery-claim.service.js';
import { ReminderInAppDeliveryService } from '../../../../src/bank/reminders/reminder-in-app-delivery.service.js';
import { ReminderSweepService } from '../../../../src/bank/reminders/reminder-sweep.service.js';
import {
  createInMemoryReminderDeliveryRepo,
  createInMemoryReminderNotificationRepo,
  createInMemoryReminderPreferenceRepo,
} from '../in-memory/in-memory-reminder-repos.js';

// Unit setup of the claim and sweep services over the in-memory reminder repositories, with a
// settable clock, a fake Calendar, mailer and logger.

export const NOW = new Date('2026-03-02T12:00:00Z');
export const TODAY = '2026-03-02';

/**
 * @param {Partial<OccurrenceResponse>} [fields] - Fields to override.
 * @returns {OccurrenceResponse} An open debt occurrence due today.
 */
export function occurrence(fields: Partial<OccurrenceResponse> = {}): OccurrenceResponse {
  return {
    kind: 'debt',
    source_account: { id: 1, name: 'Loan', type: 'debt' },
    bill: null,
    source_bill: null,
    nominal_date: TODAY,
    effective_date: TODAY,
    expected_amount: '500.00',
    currency: 'BRL',
    status: 'open',
    payment: null,
    default_paying_account: null,
    ...fields,
  };
}

/**
 * @returns {object} The services and their doubles; every call builds fresh ones.
 */
export function setupReminders() {
  const preferences = createInMemoryReminderPreferenceRepo();
  const deliveries = createInMemoryReminderDeliveryRepo();
  const notifications = createInMemoryReminderNotificationRepo();
  const repositories = new Map<unknown, unknown>([
    [ReminderPreference, preferences],
    [ReminderDelivery, deliveries],
    [ReminderNotification, notifications],
  ]);
  const manager = {
    getRepository: (entity: unknown) => repositories.get(entity),
    transaction: async <R>(work: (m: unknown) => Promise<R>): Promise<R> => work(manager),
  };
  Object.assign(preferences, { manager });

  const clock = { now: NOW };
  const calendar = { calendar: jest.fn(async (_owner: unknown, _range: unknown) => ({ occurrences: [occurrence()], totals: [] })) };
  const mailer = { send: jest.fn(async (_userId: number, _occurrence: unknown): Promise<string | null> => null) };
  const mailConfig = { enabled: true };
  const logger = { error: jest.fn(), warn: jest.fn() };
  const claims = new ReminderDeliveryClaimService(
    preferences as unknown as Repository<ReminderPreference>,
    deliveries as unknown as Repository<ReminderDelivery>,
  );
  const inApp = new ReminderInAppDeliveryService(preferences as unknown as Repository<ReminderPreference>);
  const service = new ReminderSweepService(
    preferences as unknown as Repository<ReminderPreference>,
    calendar as never,
    claims,
    inApp,
    mailer as never,
    mailConfig as never,
    logger as never,
    () => clock.now,
  );
  const enable = (userId: number, fields: Partial<ReminderPreference> = {}) =>
    preferences.save(preferences.create({ userId, enabled: true, leadDays: 3, lastSweptAt: null, ...fields }));

  return { preferences, deliveries, notifications, clock, calendar, mailer, mailConfig, logger, claims, inApp, service, enable };
}
