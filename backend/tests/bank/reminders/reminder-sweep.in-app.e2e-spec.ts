import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { type Body } from '../../support/bank/bank-e2e.js';
import { ALICE, ALICE_ORG, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { calendarE2e, clearRepos } from '../../support/bank/calendar/calendar-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { mockRecipients } from '../../support/bank/reminders/fake-auth.module.js';
import { mockDeliver } from '../../support/bank/reminders/fake-mail.module.js';

jest.mock('../../../src/auth/auth.module.js', () => jest.requireActual('../../support/bank/reminders/fake-auth.module.js'));
jest.mock('../../../src/mail/mail.module.js', () => jest.requireActual('../../support/bank/reminders/fake-mail.module.js'));
jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// The in-app channel of the sweep, through the real Calendar, routes and cache interceptor.

const SECRET = 'sweep-secret-of-at-least-32-characters';
const isoDay = (offset: number): string => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const TOMORROW = isoDay(1);
// A monthly schedule whose next nominal date is tomorrow.
const SCHEDULE = { due_day: Number(TOMORROW.slice(8)), bills_from: `${TOMORROW.slice(0, 7)}-01` };

describe('bank reminder sweep in-app channel (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let output: string[];
  const { debt, card, provider, addBill, addPayment, addProviderPayment, archive } = calendarE2e(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp({
      WARD_REMINDER_SWEEP_SECRET: SECRET, FRONTEND_BASE_URL: 'https://app.example', WARD_LOG_LEVEL: 'debug',
    }));
  }, 30_000);

  beforeEach(async () => {
    output = [];
    for (const level of ['debug', 'info', 'warn', 'error'] as const) {
      jest.spyOn(console, level).mockImplementation((...args) => {
        output.push(JSON.stringify(args));
      });
    }
    clearRepos(repos);
    mockDeliver.mockReset().mockResolvedValue({ messageId: 'id' });
    mockRecipients.clear();
    await preference({ in_app_enabled: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  const preference = (body: Body) => send(app, 'patch', '/bank/reminders.json', ALICE, body).expect(200);
  const sweep = () => request(app.getHttpServer())
    .post('/bank/reminders/sweep.json').set('X-Ward-Sweep-Secret', SECRET).expect(200);
  // Forgets the cursor, as a later day would.
  const sweepAgain = async () => {
    await repos.reminderPreferences.update({ userId: Number(ALICE) }, { lastSweptAt: null });
    return sweep();
  };
  const items = () => repos.reminderNotifications.rows;
  const oneOff = async (fields: Body = {}) => {
    const { id } = await provider(null, { due_day: null }, { name: 'Acme' });
    const bill = await addBill({ providerAccountId: id, dueDate: TOMORROW, description: 'Internet', notes: 'private notes', ...fields });
    return { providerId: id as number, bill };
  };

  it('serves a user without an email address and invalidates /bank only when it created', async () => {
    await oneOff();

    const first = await sweep();
    const second = await sweepAgain();

    expect(first.body).toMatchObject({ processed: 1, sent: 0, failed: 0, in_app_created: 1, in_app_failed: 0 });
    expect(first.headers['x-cache-invalidate']).toBe('/bank');
    expect(first.headers['x-skip-cache']).toBe('true');
    expect(first.headers['cache-control']).toBe('no-store');
    expect(second.body).toMatchObject({ processed: 1, in_app_created: 0 });
    expect(second.headers['x-cache-invalidate']).toBeUndefined();
    expect(mockDeliver).not.toHaveBeenCalled();
    expect(items()).toHaveLength(1);
  });

  it('stores the listed content only and keeps it out of the logs', async () => {
    const { providerId, bill } = await oneOff();
    await preference({ enabled: true });
    mockRecipients.set(Number(ALICE), 'alice@example.com');
    mockDeliver.mockRejectedValue(new Error('rejected recipients: alice@example.com'));

    await sweep();

    const { id, createdAt, updatedAt, ...stored } = items()[0] as unknown as Record<string, unknown>;
    expect(stored).toEqual({
      userId: Number(ALICE), kind: 'bill', sourceAccountId: providerId, sourceBillId: bill.id, nominalDate: TOMORROW,
      billName: 'Internet', accountName: 'Acme', amount: '50.00', currency: expect.any(String), readAt: null,
    });
    expect([id, createdAt, updatedAt]).not.toContain(undefined);
    const logs = output.join('\n');
    for (const content of ['Internet', 'Acme', 'private notes', 'alice@example.com', '50.00', SECRET]) {
      expect(logs).not.toContain(content);
    }
  });

  it('stores a null amount when none is expected', async () => {
    await oneOff({ expectedAmount: null });

    await sweep();

    expect(items()).toMatchObject([{ amount: null }]);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['an archived debt', async () => archive(null, (await debt(null, SCHEDULE)).id)],
    ['a one-off bill of an archived provider', async () => archive(null, (await oneOff()).providerId)],
    ['a deleted bill', async () => {
      const { bill } = await oneOff();
      await repos.bills.delete({ id: bill.id });
    }],
    ['a hidden debt', () => debt(null, { ...SCHEDULE, show_in_calendar: false })],
    ['an organization debt', () => debt(ALICE_ORG, SCHEDULE)],
    ['a credit card statement', () => card(null, { due_day: SCHEDULE.due_day, closing_day: 1 })],
    ['an out-of-window bill', () => oneOff({ dueDate: isoDay(5) })],
    ['a paid debt', async () => addPayment({ sourceAccountId: (await debt(null, SCHEDULE)).id, dueDate: TOMORROW })],
    ['a skipped recurring provider bill', async () => {
      const { id } = await provider(null, SCHEDULE);
      await addProviderPayment(id, { dueDate: TOMORROW, status: 'skipped' });
    }],
  ])('creates no item for %s', async (_label, seed) => {
    await seed();

    expect((await sweep()).body).toMatchObject({ processed: 1, in_app_created: 0, in_app_failed: 0 });
    expect(items()).toEqual([]);
  });

  it.each<[string, (providerId: number, billId: number) => Promise<unknown>]>([
    ['paid', (providerId, billId) => addPayment({ sourceAccountId: providerId, billId, dueDate: TOMORROW })],
    ['archived', (providerId) => archive(null, providerId)],
    ['deleted', (_providerId, id) => repos.bills.delete({ id })],
    ['renamed', (_providerId, id) => repos.bills.update({ id }, { description: 'Renamed' })],
  ])('leaves the item unchanged when the bill is %s after delivery', async (_label, change) => {
    const { providerId, bill } = await oneOff();
    await sweep();
    await change(providerId, bill.id);

    expect((await sweepAgain()).body).toMatchObject({ in_app_created: 0 });
    expect(items()).toMatchObject([{ billName: 'Internet', accountName: 'Acme' }]);
  });

  it('creates a second item for a changed due date only', async () => {
    const { bill } = await oneOff();
    await sweep();

    await preference({ lead_days: 14 });
    await preference({ in_app_enabled: false });
    await preference({ in_app_enabled: true });
    expect((await sweep()).body).toMatchObject({ in_app_created: 0 });

    await repos.bills.update({ id: bill.id }, { dueDate: isoDay(2) });
    expect((await sweepAgain()).body).toMatchObject({ in_app_created: 1 });
    expect(items().map(({ nominalDate }) => nominalDate)).toEqual([TOMORROW, isoDay(2)]);
  });
});
