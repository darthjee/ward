import { eligibleOccurrences } from '../../../src/bank/reminders/reminder-eligibility.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';
import { NOW, occurrence, setupReminders, TODAY } from '../../support/bank/reminders/reminder-setup.js';

const [target] = eligibleOccurrences([occurrence()], TODAY, 3);

describe('ReminderInAppDeliveryService', () => {
  let setup: ReturnType<typeof setupReminders>;

  beforeEach(async () => {
    setup = setupReminders();
    await setup.enable(7, { enabled: false, inAppEnabled: true });
  });

  const deliver = (fields: object = {}) => setup.inApp.deliver(7, { ...target, ...fields }, NOW);

  it('inserts the snapshot, and only it, under a locked preference', async () => {
    await expect(deliver()).resolves.toBe(1);

    expect(setup.preferences.locks).toEqual(['pessimistic_write']);
    expect({ ...setup.notifications.rows[0] }).toEqual({
      id: 1, userId: 7, kind: 'debt', sourceAccountId: 1, sourceBillId: 0, nominalDate: TODAY, billName: 'Loan',
      accountName: 'Loan', amount: '500.00', currency: 'BRL', readAt: null,
      createdAt: expect.any(Date), updatedAt: expect.any(Date),
    });
  });

  it('keeps an amount that is not set as null', async () => {
    await deliver({ amount: null });

    expect(setup.notifications.rows[0].amount).toBeNull();
  });

  it('skips an identity already delivered, keeping the first snapshot, read or not', async () => {
    await deliver();
    await setup.notifications.update({ id: 1 }, { readAt: NOW });

    await expect(deliver({ billName: 'Renamed', providerName: 'Renamed' })).resolves.toBeNull();
    expect(setup.notifications.rows).toMatchObject([{ billName: 'Loan', accountName: 'Loan', readAt: NOW }]);
  });

  it.each([
    ['due date', { nominalDate: '2026-03-03' }],
    ['provider or source', { sourceAccountId: 2 }],
    ['bill', { kind: 'bill', sourceBillId: 4 }],
  ])('creates a new item for a changed %s', async (_label, fields) => {
    await deliver();

    await expect(deliver(fields)).resolves.toBe(2);
  });

  it('creates no second item when the lead window changes', async () => {
    await deliver();
    await setup.preferences.update({ userId: 7 }, { leadDays: 14 });

    await expect(deliver()).resolves.toBeNull();
    expect(setup.notifications.rows).toHaveLength(1);
  });

  it.each([
    ['disabled', { inAppEnabled: false }],
    ['gone', { userId: 8 }],
  ])('skips when the preference was %s before the lock', async (_label, fields) => {
    await setup.preferences.update({ userId: 7 }, fields);

    await expect(deliver()).resolves.toBeNull();
    expect(setup.notifications.rows).toEqual([]);
  });

  it('skips when the window no longer covers the occurrence', async () => {
    await expect(deliver({ nominalDate: '2026-03-09' })).resolves.toBeNull();
    expect(setup.notifications.rows).toEqual([]);
  });

  it('skips on a duplicate-key insert and rethrows anything else', async () => {
    jest.spyOn(setup.notifications, 'save').mockRejectedValueOnce(mysqlError('ER_DUP_ENTRY'));
    await expect(deliver()).resolves.toBeNull();

    jest.spyOn(setup.notifications, 'save').mockRejectedValueOnce(new Error('boom'));
    await expect(deliver()).rejects.toThrow('boom');
  });
});
