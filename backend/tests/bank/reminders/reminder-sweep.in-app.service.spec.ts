import { occurrence, setupReminders } from '../../support/bank/reminders/reminder-setup.js';

const debts = (count: number) => Array.from({ length: count }, (_v, index) =>
  occurrence({ source_account: { id: index + 1, name: `Loan ${index}`, type: 'debt' } }));

const IN_APP_ONLY = { enabled: false, inAppEnabled: true };
const BOTH = { enabled: true, inAppEnabled: true };

describe('ReminderSweepService (in-app channel)', () => {
  let setup: ReturnType<typeof setupReminders>;

  beforeEach(() => {
    setup = setupReminders();
  });

  const sweep = () => setup.service.sweep();
  const withOccurrences = (count: number) =>
    setup.calendar.calendar.mockResolvedValue({ occurrences: debts(count), totals: [] });
  const enableMany = async (count: number, fields: object) => {
    for (let userId = 1; userId <= count; userId += 1) await setup.enable(userId, fields);
  };
  const logs = () => [...setup.logger.warn.mock.calls, ...setup.logger.error.mock.calls];

  it.each([
    ['off', 'off', { enabled: false, inAppEnabled: false }, 0, 0],
    ['on', 'off', { enabled: true, inAppEnabled: false }, 1, 0],
    ['off', 'on', IN_APP_ONLY, 0, 1],
    ['on', 'on', BOTH, 1, 1],
  ])('email %s and in-app %s', async (_email, _inApp, fields, sent, created) => {
    await setup.enable(7, fields);

    await expect(sweep()).resolves.toMatchObject({ processed: sent || created, sent, in_app_created: created });
    expect(setup.deliveries.rows).toHaveLength(sent);
    expect(setup.notifications.rows).toHaveLength(created);
  });

  it('serves in-app users with email disabled, touching no delivery row', async () => {
    await setup.enable(7, BOTH);
    await setup.enable(8);
    setup.mailConfig.enabled = false;
    const spies = (['findOne', 'save', 'update'] as const).map((method) => jest.spyOn(setup.deliveries, method));

    await expect(sweep()).resolves.toEqual({
      processed: 1, sent: 0, failed: 0, skipped_mail_disabled: true, has_more: false, in_app_created: 1, in_app_failed: 0,
    });
    spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
    expect(setup.mailer.send).not.toHaveBeenCalled();
    expect(setup.preferences.rows.map(({ lastSweptAt }) => lastSweptAt === null)).toEqual([false, true]);
  });

  it('creates the item before any send, whatever the email outcome', async () => {
    await setup.enable(7, BOTH);
    let itemsAtSend = 0;
    setup.mailer.send.mockImplementation(async () => {
      itemsAtSend = setup.notifications.rows.length;
      return 'mail_failed';
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 1, failed: 1, in_app_created: 1 });
    expect(itemsAtSend).toBe(1);
  });

  it.each([
    ['no recipient', () => setup.mailer.send.mockResolvedValue('recipient_unavailable')],
    ['a throwing mailer', () => setup.mailer.send.mockRejectedValue(new Error('secret address'))],
  ])('keeps the item with %s', async (_label, arrange) => {
    await setup.enable(7, BOTH);
    arrange();

    await expect(sweep()).resolves.toMatchObject({ in_app_created: 1, in_app_failed: 0 });
    expect(setup.notifications.rows).toHaveLength(1);
  });

  it('sends the email when the insert fails, and retries the item in a later sweep', async () => {
    await setup.enable(7, BOTH);
    jest.spyOn(setup.notifications, 'save').mockRejectedValueOnce(new Error('secret bill name'));

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 1, in_app_created: 0, in_app_failed: 1 });
    expect(setup.deliveries.rows).toMatchObject([{ status: 'sent', attemptCount: 1 }]);
    expect(logs()).toEqual([
      ['in-app reminder delivery failed', { context: 'ReminderSweepService', userId: 7, errorCode: 'in_app_delivery_failed' }],
    ]);
    await setup.preferences.update({ userId: 7 }, { lastSweptAt: null });
    await expect(sweep()).resolves.toMatchObject({ sent: 0, in_app_created: 1 });
  });

  it('goes on to the next occurrence after a failed one', async () => {
    await setup.enable(7, IN_APP_ONLY);
    withOccurrences(3);
    jest.spyOn(setup.notifications, 'save').mockRejectedValueOnce(new Error('boom'));

    await expect(sweep()).resolves.toMatchObject({ processed: 1, in_app_created: 2, in_app_failed: 1 });
  });

  it('fails both channels when the occurrences cannot be loaded', async () => {
    await setup.enable(7, BOTH);
    setup.calendar.calendar.mockRejectedValueOnce(new Error('boom'));

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 0, in_app_created: 0 });
    expect(setup.calendar.calendar).toHaveBeenCalledTimes(1);
  });

  it('creates nothing when in-app is disabled between the listing and the lock', async () => {
    await setup.enable(7, IN_APP_ONLY);
    setup.calendar.calendar.mockImplementation(async () => {
      await setup.preferences.update({ userId: 7 }, { inAppEnabled: false });
      return { occurrences: [occurrence()], totals: [] };
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 0, in_app_created: 0, has_more: false });
    expect(setup.notifications.rows).toEqual([]);
  });

  it('keeps an item disabled after the commit, leaving the changed owner unmarked', async () => {
    await setup.enable(7, BOTH);
    setup.mailer.send.mockImplementation(async () => {
      await setup.preferences.update({ userId: 7 }, { inAppEnabled: false });
      return null;
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 0, in_app_created: 1, has_more: true });
    expect(setup.notifications.rows).toHaveLength(1);
    expect(setup.preferences.rows[0].lastSweptAt).toBeNull();
  });

  it('serves a channel enabled during a sweep in a later call', async () => {
    await setup.enable(7);
    setup.mailer.send.mockImplementationOnce(async () => {
      await setup.preferences.update({ userId: 7 }, { inAppEnabled: true });
      return null;
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 0, in_app_created: 0, has_more: true });
    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 0, in_app_created: 1 });
  });

  it('caps in-app at 500 items and failures, without using email budget or skips', async () => {
    await enableMany(3, BOTH);
    withOccurrences(300);
    jest.spyOn(setup.notifications, 'save').mockRejectedValueOnce(new Error('boom'));

    await expect(sweep()).resolves.toMatchObject({
      processed: 1, sent: 500, in_app_created: 499, in_app_failed: 1, has_more: true,
    });
    expect(setup.preferences.rows.map(({ lastSweptAt }) => lastSweptAt === null)).toEqual([false, true, true]);
    // The cut-off owner's 200 delivered are skips. The marked owner's failed item waits for another day.
    await expect(sweep()).resolves.toMatchObject({ processed: 2, sent: 400, in_app_created: 400, has_more: false });
    expect(setup.notifications.rows).toHaveLength(899);
  });

  it('goes on with email once in-app is capped', async () => {
    await setup.enable(1, IN_APP_ONLY);
    await setup.enable(2, IN_APP_ONLY);
    await setup.enable(3);
    withOccurrences(300);

    await expect(sweep()).resolves.toMatchObject({ processed: 2, sent: 300, in_app_created: 500, has_more: true });
    expect(setup.preferences.rows.map(({ lastSweptAt }) => lastSweptAt === null)).toEqual([false, true, false]);
  });

  it('goes on with in-app once email is capped', async () => {
    await setup.enable(1);
    await setup.enable(2);
    await setup.enable(3, IN_APP_ONLY);
    withOccurrences(300);
    await setup.enable(4, BOTH);
    setup.calendar.calendar.mockResolvedValueOnce({ occurrences: debts(300), totals: [] })
      .mockResolvedValueOnce({ occurrences: debts(300), totals: [] })
      .mockResolvedValue({ occurrences: debts(50), totals: [] });

    await expect(sweep()).resolves.toMatchObject({ processed: 2, sent: 500, in_app_created: 100, has_more: true });
    expect(setup.preferences.rows.map(({ lastSweptAt }) => lastSweptAt === null)).toEqual([false, true, false, true]);
  });

  it('ends the call once every served channel is capped', async () => {
    await enableMany(3, IN_APP_ONLY);
    withOccurrences(500);
    setup.mailConfig.enabled = false;

    await expect(sweep()).resolves.toMatchObject({ processed: 1, in_app_created: 500, has_more: true });
    expect(setup.calendar.calendar).toHaveBeenCalledTimes(1);
  });

  it('starts no delivery of either channel after 60 seconds', async () => {
    await enableMany(2, BOTH);
    setup.mailer.send.mockImplementation(async () => {
      setup.clock.now = new Date(setup.clock.now.getTime() + 60_000);
      return null;
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 1, in_app_created: 1, has_more: true });
    expect(setup.calendar.calendar).toHaveBeenCalledTimes(1);
  });
});
