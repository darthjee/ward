import type { DataSource, Repository } from 'typeorm';
import { AccountTypeRegistry } from '../../../../src/bank/account-types/account-type.registry.js';
import { CalendarQuery } from '../../../../src/bank/calendar/calendar.query.js';
import { CalendarService } from '../../../../src/bank/calendar/calendar.service.js';
import { Account } from '../../../../src/bank/entities/account.entity.js';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { ReminderDelivery } from '../../../../src/bank/entities/reminder-delivery.entity.js';
import { ReminderNotification } from '../../../../src/bank/entities/reminder-notification.entity.js';
import { ReminderPreference } from '../../../../src/bank/entities/reminder-preference.entity.js';
import { ReminderDeliveryClaimService } from '../../../../src/bank/reminders/reminder-delivery-claim.service.js';
import { ReminderInAppDeliveryService } from '../../../../src/bank/reminders/reminder-in-app-delivery.service.js';
import { ReminderSweepService } from '../../../../src/bank/reminders/reminder-sweep.service.js';
import { insertAccount } from '../../database/integration/bank-seed.js';

// The sweep over real MySQL repositories and the real Calendar (provider-expense accounts and
// one-off bills only), with a fake mailer.

const DAY_MS = 24 * 60 * 60 * 1000;

/** The nominal date of every seeded bill: tomorrow (UTC). */
export const tomorrow = (): string => new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);

/**
 * Seeds a user's preference (email enabled unless `channels` says otherwise) and a provider with `bills` one-off bills due tomorrow.
 * @param {DataSource} ds - The test data source.
 * @param {number} userId - The owner.
 * @param {number} bills - How many bills.
 * @param {Partial<ReminderPreference>} [channels] - Preference fields to override.
 * @returns {Promise<void>}
 */
export async function seedOwner(
  ds: DataSource, userId: number, bills = 1, channels: Partial<ReminderPreference> = {},
): Promise<void> {
  const providerId = await insertAccount(ds, { userId }, `Provider ${userId}`);
  await ds.query('UPDATE bank_accounts SET type = \'provider_expense\' WHERE id = ?', [providerId]);
  const repository = ds.getRepository(ProviderBill);
  await repository.save(Array.from({ length: bills }, (_v, index) => repository.create({
    providerAccountId: providerId,
    payingAccountId: null,
    kind: 'one_off',
    dueDate: tomorrow(),
    expectedAmount: 1000n,
    description: `Bill ${index}`,
    notes: null,
  })));
  await ds.getRepository(ReminderPreference).save({ userId, enabled: true, leadDays: 3, lastSweptAt: null, ...channels });
}

/**
 * @param {DataSource} ds - The test data source.
 * @returns {object} The repositories, the services and the mailer's mock.
 */
export function reminderDatabaseSetup(ds: DataSource) {
  const preferences: Repository<ReminderPreference> = ds.getRepository(ReminderPreference);
  const deliveries: Repository<ReminderDelivery> = ds.getRepository(ReminderDelivery);
  const notifications: Repository<ReminderNotification> = ds.getRepository(ReminderNotification);
  const calendar = new CalendarService(
    new CalendarQuery(ds.getRepository(Account), ds.getRepository(ProviderBill), ds.getRepository(BillPayment), new AccountTypeRegistry([])),
    {} as never,
  );
  const mailer = { send: jest.fn(async (_userId: number, _occurrence: unknown): Promise<string | null> => null) };
  const logger = { error: jest.fn(), warn: jest.fn() };
  const claims = new ReminderDeliveryClaimService(preferences, deliveries);
  const inApp = new ReminderInAppDeliveryService(preferences);
  const service = new ReminderSweepService(
    preferences,
    calendar,
    claims,
    inApp,
    mailer as never,
    { enabled: true } as never,
    logger as never,
    () => new Date(),
  );

  return { preferences, deliveries, notifications, mailer, logger, inApp, service };
}
