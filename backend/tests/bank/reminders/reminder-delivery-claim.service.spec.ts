import { eligibleOccurrences } from '../../../src/bank/reminders/reminder-eligibility.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';
import { NOW, occurrence, setupReminders, TODAY } from '../../support/bank/reminders/reminder-setup.js';

const [target] = eligibleOccurrences([occurrence()], TODAY, 3);
const ago = (ms: number): Date => new Date(NOW.getTime() - ms);
const MINUTE = 60_000;
const YESTERDAY = new Date('2026-03-01T23:59:00Z');

describe('ReminderDeliveryClaimService', () => {
  let setup: ReturnType<typeof setupReminders>;

  beforeEach(async () => {
    setup = setupReminders();
    await setup.enable(7);
  });

  const claim = () => setup.claims.claim(7, target, NOW);
  const existing = (fields: object) => setup.deliveries.save(setup.deliveries.create({
    userId: 7, kind: 'debt', sourceAccountId: 1, sourceBillId: 0, nominalDate: TODAY, leadDays: 14,
    status: 'failed', attemptCount: 1, sendingStartedAt: null, sentAt: null, failedAt: null, lastErrorCode: null, ...fields,
  }));

  it('inserts a first claim under a locked preference', async () => {
    await expect(claim()).resolves.toEqual({ deliveryId: 1, attemptCount: 1 });

    expect(setup.preferences.locks).toEqual(['pessimistic_write']);
    expect(setup.deliveries.rows).toMatchObject([{ status: 'sending', attemptCount: 1, leadDays: 3, sendingStartedAt: NOW }]);
  });

  it.each([
    ['sent', { status: 'sent', sentAt: YESTERDAY }],
    ['failed today', { failedAt: ago(MINUTE) }],
    ['failed three times', { attemptCount: 3, failedAt: YESTERDAY }],
    ['under an active lease', { status: 'sending', sendingStartedAt: ago(29 * MINUTE) }],
  ])('skips a row %s', async (_label, fields) => {
    await existing(fields);
    const before = { ...setup.deliveries.rows[0] };

    await expect(claim()).resolves.toBeNull();
    expect(setup.deliveries.rows[0]).toEqual(expect.objectContaining(before));
  });

  it.each([
    ['failed on an earlier day', { attemptCount: 2, failedAt: YESTERDAY, lastErrorCode: 'mail_failed' }],
    ['with an expired lease', { attemptCount: 2, status: 'sending', sendingStartedAt: ago(30 * MINUTE) }],
  ])('claims a row %s again, keeping its lead snapshot', async (_label, fields) => {
    await existing(fields);

    await expect(claim()).resolves.toEqual({ deliveryId: 1, attemptCount: 3 });
    expect(setup.deliveries.rows).toMatchObject([
      { status: 'sending', attemptCount: 3, leadDays: 14, failedAt: null, lastErrorCode: null, sendingStartedAt: NOW },
    ]);
  });

  it('fails an expired lease with no attempt left', async () => {
    await existing({ status: 'sending', attemptCount: 3, sendingStartedAt: ago(31 * MINUTE) });

    await expect(claim()).resolves.toBeNull();
    expect(setup.deliveries.rows).toMatchObject([{ status: 'failed', lastErrorCode: 'lease_expired', failedAt: NOW }]);
  });

  it.each([
    ['disabled', { enabled: false }],
    ['gone', { userId: 8 }],
  ])('skips when the preference was %s since the listing', async (_label, fields) => {
    await setup.preferences.update({ userId: 7 }, fields);

    await expect(claim()).resolves.toBeNull();
    expect(setup.deliveries.rows).toEqual([]);
  });

  it('skips when the window no longer covers the occurrence', async () => {
    const far = { ...target, nominalDate: '2026-03-09' };

    await expect(setup.claims.claim(7, far, NOW)).resolves.toBeNull();
    expect(setup.deliveries.rows).toEqual([]);
  });

  it('skips on a duplicate-key insert and rethrows anything else', async () => {
    jest.spyOn(setup.deliveries, 'save').mockRejectedValueOnce(mysqlError('ER_DUP_ENTRY'));
    await expect(claim()).resolves.toBeNull();

    jest.spyOn(setup.deliveries, 'save').mockRejectedValueOnce(new Error('boom'));
    await expect(claim()).rejects.toThrow('boom');
  });

  it('finishes only the attempt that owns the row', async () => {
    await claim();

    await setup.claims.markSent({ deliveryId: 1, attemptCount: 2 }, NOW);
    expect(setup.deliveries.rows[0].status).toBe('sending');

    await setup.claims.markSent({ deliveryId: 1, attemptCount: 1 }, NOW);
    await setup.claims.markFailed({ deliveryId: 1, attemptCount: 1 }, 'mail_failed', NOW);
    expect(setup.deliveries.rows[0]).toMatchObject({ status: 'sent', sentAt: NOW, lastErrorCode: null });
  });
});
