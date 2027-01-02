import { NOW, occurrence, setupReminders } from '../../support/bank/reminders/reminder-setup.js';

const debts = (count: number) => Array.from({ length: count }, (_v, index) =>
  occurrence({ source_account: { id: index + 1, name: `Loan ${index}`, type: 'debt' } }));

const IDLE = {
  processed: 0, sent: 0, failed: 0, skipped_mail_disabled: false, has_more: false, in_app_created: 0, in_app_failed: 0,
};

describe('ReminderSweepService', () => {
  let setup: ReturnType<typeof setupReminders>;

  beforeEach(() => {
    setup = setupReminders();
  });

  const sweep = () => setup.service.sweep();
  const withOccurrences = (count: number) =>
    setup.calendar.calendar.mockResolvedValue({ occurrences: debts(count), totals: [] });
  const enableMany = async (count: number) => {
    for (let userId = 1; userId <= count; userId += 1) await setup.enable(userId);
  };

  it('serves no email-only owner while mail is disabled, writing nothing', async () => {
    await setup.enable(7);
    setup.mailConfig.enabled = false;

    await expect(sweep()).resolves.toEqual({ ...IDLE, skipped_mail_disabled: true });
    expect(setup.calendar.calendar).not.toHaveBeenCalled();
    expect(setup.deliveries.rows).toEqual([]);
    expect(setup.notifications.rows).toEqual([]);
    expect(setup.preferences.rows[0].lastSweptAt).toBeNull();
  });

  it('reads the owner\'s personal calendar over the window and marks it, once a day', async () => {
    await setup.enable(7, { leadDays: 7 });

    await expect(sweep()).resolves.toEqual({ ...IDLE, processed: 1, sent: 1 });
    expect(setup.calendar.calendar).toHaveBeenCalledWith({ kind: 'user', userId: 7 }, { from: '2026-03-02', to: '2026-03-11' });
    expect(setup.preferences.rows[0].lastSweptAt).toEqual(NOW);
    await expect(sweep()).resolves.toMatchObject({ processed: 0, sent: 0 });
  });

  it('skips disabled preferences and sends once across days', async () => {
    await setup.enable(7);
    await setup.enable(8, { enabled: false });
    await sweep();
    setup.clock.now = new Date('2026-03-03T01:00:00Z');
    setup.calendar.calendar.mockResolvedValue({ occurrences: [occurrence({ nominal_date: '2026-03-03' })], totals: [] });

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 1 });
    await expect(sweep()).resolves.toMatchObject({ processed: 0, sent: 0 });
    expect(setup.calendar.calendar).toHaveBeenCalledTimes(2);
  });

  it('records a failure with its code and retries on a later day only', async () => {
    await setup.enable(7);
    setup.mailer.send.mockResolvedValue('recipient_unavailable');

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 0, failed: 1 });
    expect(setup.deliveries.rows).toMatchObject([{ status: 'failed', lastErrorCode: 'recipient_unavailable' }]);
    await setup.preferences.update({ userId: 7 }, { lastSweptAt: null });
    await expect(sweep()).resolves.toMatchObject({ processed: 1, failed: 0 });
  });

  it('logs ids and a fixed code for a failing owner, marks it and goes on', async () => {
    await enableMany(2);
    setup.calendar.calendar.mockRejectedValueOnce(new Error('secret bill name'));

    await expect(sweep()).resolves.toMatchObject({ processed: 2, sent: 1, has_more: false });
    expect(setup.logger.error.mock.calls).toEqual([
      ['reminder sweep failed for owner', { context: 'ReminderSweepService', userId: 1, errorCode: 'owner_sweep_failed' }],
    ]);
  });

  it('handles 100 owners per call until all are reached', async () => {
    await enableMany(150);

    await expect(sweep()).resolves.toMatchObject({ processed: 100, sent: 100, has_more: true });
    await expect(sweep()).resolves.toMatchObject({ processed: 50, sent: 50, has_more: false });
  });

  it('starts at most 500 attempts and leaves the cut-off owner unmarked', async () => {
    await enableMany(3);
    withOccurrences(300);

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 500, has_more: true });
    expect(setup.preferences.rows[1].lastSweptAt).toBeNull();
    await expect(sweep()).resolves.toMatchObject({ processed: 2, sent: 400, has_more: false });
    expect(setup.deliveries.rows).toHaveLength(900);
  });

  it('stops starting attempts after 60 seconds', async () => {
    await enableMany(2);
    withOccurrences(3);
    setup.mailer.send.mockImplementation(async () => {
      setup.clock.now = new Date(setup.clock.now.getTime() + 30_000);
      return null;
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 0, sent: 2, has_more: true });
    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 2, has_more: true });
    expect(setup.deliveries.rows).toHaveLength(4);
  });

  it('does not mark a preference changed during the sweep', async () => {
    await setup.enable(7);
    setup.mailer.send.mockImplementation(async () => {
      await setup.preferences.update({ userId: 7 }, { leadDays: 14 });
      return null;
    });

    await expect(sweep()).resolves.toMatchObject({ processed: 0, sent: 1, has_more: true });
    expect(setup.preferences.rows[0].lastSweptAt).toBeNull();
  });

  it('stops sending once the preference is disabled between the listing and the claim', async () => {
    await setup.enable(7);
    setup.calendar.calendar.mockImplementation(async () => {
      await setup.preferences.update({ userId: 7 }, { enabled: false });
      return { occurrences: [occurrence()], totals: [] };
    });

    await expect(sweep()).resolves.toMatchObject({ sent: 0, has_more: false });
    expect(setup.mailer.send).not.toHaveBeenCalled();
  });
});
