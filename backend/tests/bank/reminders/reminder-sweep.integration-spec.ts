import { reminderDatabaseSetup, seedOwner } from '../../support/bank/reminders/reminder-database.js';
import { useMigratedDataSource } from '../../support/database/integration/migrated-data-source.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (ms: number): Date => new Date(Date.now() - ms);

describe('bill-reminder sweep (MySQL)', () => {
  const dataSource = useMigratedDataSource();
  let setup: ReturnType<typeof reminderDatabaseSetup>;

  beforeEach(() => {
    setup = reminderDatabaseSetup(dataSource());
  });

  afterEach(() => {
    expect(setup.logger.error).not.toHaveBeenCalled();
  });

  const sweep = () => setup.service.sweep();
  const rows = () => setup.deliveries.find({ order: { id: 'ASC' } });
  const sweepAgain = async () => {
    await setup.preferences.update({ enabled: true }, { lastSweptAt: null });
    return sweep();
  };

  it('gives one claim and one send per occurrence to two concurrent sweeps', async () => {
    await seedOwner(dataSource(), 1, 5);
    setup.mailer.send.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return null;
    });

    const [first, second] = await Promise.all([sweep(), sweep()]);

    expect(first.sent + second.sent).toBe(5);
    expect(setup.mailer.send).toHaveBeenCalledTimes(5);
    expect(await rows()).toHaveLength(5);
    expect((await rows()).every(({ status, attemptCount }) => status === 'sent' && attemptCount === 1)).toBe(true);
  });

  it('leaves an active lease alone and reclaims an expired one', async () => {
    await seedOwner(dataSource(), 1);
    await sweep();
    await setup.deliveries.update({ userId: 1 }, { status: 'sending', sentAt: null, sendingStartedAt: ago(20 * 60_000) });

    await expect(sweepAgain()).resolves.toMatchObject({ sent: 0 });

    await setup.deliveries.update({ userId: 1 }, { sendingStartedAt: ago(31 * 60_000) });
    await expect(sweepAgain()).resolves.toMatchObject({ sent: 1 });
    expect(await rows()).toMatchObject([{ status: 'sent', attemptCount: 2 }]);

    await setup.deliveries.update({ userId: 1 }, { status: 'sending', attemptCount: 3, sendingStartedAt: ago(31 * 60_000) });
    await expect(sweepAgain()).resolves.toMatchObject({ sent: 0 });
    expect(await rows()).toMatchObject([{ status: 'failed', lastErrorCode: 'lease_expired' }]);
  });

  it('makes one attempt a day, three in all', async () => {
    await seedOwner(dataSource(), 1);
    setup.mailer.send.mockResolvedValue('mail_failed');
    const nextDay = () => setup.deliveries.update({ userId: 1 }, { failedAt: ago(DAY_MS) });

    await expect(sweep()).resolves.toMatchObject({ failed: 1 });
    await expect(sweepAgain()).resolves.toMatchObject({ failed: 0 });
    for (const failed of [1, 1, 0]) {
      await nextDay();
      await expect(sweepAgain()).resolves.toMatchObject({ failed });
    }

    expect(setup.mailer.send).toHaveBeenCalledTimes(3);
    expect(await rows()).toMatchObject([{ status: 'failed', attemptCount: 3, lastErrorCode: 'mail_failed' }]);
  });

  it('reaches more than 100 owners over repeated calls', async () => {
    for (let userId = 1; userId <= 105; userId += 1) await seedOwner(dataSource(), userId);

    await expect(sweep()).resolves.toMatchObject({ processed: 100, sent: 100, has_more: true });
    await expect(sweep()).resolves.toMatchObject({ processed: 5, sent: 5, has_more: false });
    await expect(sweep()).resolves.toMatchObject({ processed: 0, sent: 0 });
  });

  it('sends more than 500 reminders over repeated calls', async () => {
    for (const userId of [1, 2, 3]) await seedOwner(dataSource(), userId, 200);

    await expect(sweep()).resolves.toMatchObject({ processed: 2, sent: 500, has_more: true });
    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 100, has_more: false });
    expect(await setup.deliveries.countBy({ status: 'sent' })).toBe(600);
  });
});
