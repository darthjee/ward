import { createInMemoryBankRepo, type InMemoryBankRepo } from './in-memory-bank-repos.js';
import { mysqlError } from './in-memory-where.js';
import { ReminderDelivery } from '../../../../src/bank/entities/reminder-delivery.entity.js';
import { ReminderNotification } from '../../../../src/bank/entities/reminder-notification.entity.js';
import { ReminderPreference } from '../../../../src/bank/entities/reminder-preference.entity.js';

export type InMemoryReminderPreferenceRepo = InMemoryBankRepo<ReminderPreference>;

export type InMemoryReminderDeliveryRepo = InMemoryBankRepo<ReminderDelivery>;

export type InMemoryReminderNotificationRepo = InMemoryBankRepo<ReminderNotification>;

const NOTIFICATION_KEY = ['userId', 'kind', 'sourceAccountId', 'sourceBillId', 'nominalDate'] as const;

const DELIVERY_KEY = ['userId', 'kind', 'sourceAccountId', 'sourceBillId', 'nominalDate', 'leadDays'] as const;

function checkUniqueUser(preference: ReminderPreference, others: ReminderPreference[]): void {
  if (others.some((other) => other.userId === preference.userId)) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

function checkDeliveryKey(delivery: ReminderDelivery, others: ReminderDelivery[]): void {
  if (others.some((other) => DELIVERY_KEY.every((field) => other[field] === delivery[field]))) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

function checkNotificationKey(notification: ReminderNotification, others: ReminderNotification[]): void {
  if (others.some((other) => NOTIFICATION_KEY.every((field) => other[field] === notification[field]))) {
    throw mysqlError('ER_DUP_ENTRY');
  }
}

/** The `bank_reminder_preferences` stand-in, with the unique `user_id` index. */
export function createInMemoryReminderPreferenceRepo(): InMemoryReminderPreferenceRepo {
  return createInMemoryBankRepo(ReminderPreference, checkUniqueUser);
}

/** The `bank_reminder_deliveries` stand-in, with the unique delivery key. */
export function createInMemoryReminderDeliveryRepo(): InMemoryReminderDeliveryRepo {
  return createInMemoryBankRepo(ReminderDelivery, checkDeliveryKey);
}

/** The `bank_reminder_notifications` stand-in, with the unique occurrence identity. */
export function createInMemoryReminderNotificationRepo(): InMemoryReminderNotificationRepo {
  return createInMemoryBankRepo(ReminderNotification, checkNotificationKey);
}
