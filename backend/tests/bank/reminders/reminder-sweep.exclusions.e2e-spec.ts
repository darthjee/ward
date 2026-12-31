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

// What never delivers, through the real Calendar (model.md, *Eligibility*).

const SECRET = 'sweep-secret-of-at-least-32-characters';
const TOMORROW = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
// A monthly schedule whose next nominal date is tomorrow.
const SCHEDULE = { due_day: Number(TOMORROW.slice(8)), bills_from: `${TOMORROW.slice(0, 7)}-01` };

describe('bank reminder sweep exclusions (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { debt, provider, addBill, addPayment, addProviderPayment, archive } = calendarE2e(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp({ WARD_REMINDER_SWEEP_SECRET: SECRET, FRONTEND_BASE_URL: 'https://app.example' }));
  }, 30_000);

  beforeEach(async () => {
    clearRepos(repos);
    mockDeliver.mockReset().mockResolvedValue({ messageId: 'id' });
    mockRecipients.clear();
    mockRecipients.set(Number(ALICE), 'alice@example.com');
    await send(app, 'patch', '/bank/reminders.json', ALICE, { enabled: true }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  const sweep = async (): Promise<Body> => (await request(app.getHttpServer())
    .post('/bank/reminders/sweep.json').set('X-Ward-Sweep-Secret', SECRET).expect(200)).body;
  const oneOff = (providerAccountId: number) => addBill({ providerAccountId, dueDate: TOMORROW });

  it.each<[string, () => Promise<unknown>]>([
    ['an archived debt', async () => archive(null, (await debt(null, SCHEDULE)).id)],
    ['a one-off bill of an archived provider', async () => {
      const { id } = await provider(null, { due_day: null });
      await oneOff(id);
      await archive(null, id);
    }],
    ['a hidden debt', () => debt(null, { ...SCHEDULE, show_in_calendar: false })],
    ['a hidden recurring provider bill', () => provider(null, { ...SCHEDULE, show_in_calendar: false })],
    ['an organization debt', () => debt(ALICE_ORG, SCHEDULE)],
    ['a paid debt', async () => addPayment({ sourceAccountId: (await debt(null, SCHEDULE)).id, dueDate: TOMORROW })],
    ['a skipped recurring provider bill', async () => {
      const { id } = await provider(null, SCHEDULE);
      await addProviderPayment(id, { dueDate: TOMORROW, status: 'skipped' });
    }],
    ['a paid one-off bill', async () => {
      const { id } = await provider(null, { due_day: null });
      const bill = await oneOff(id);
      await addPayment({ sourceAccountId: id, billId: bill.id, dueDate: TOMORROW });
    }],
  ])('sends nothing for %s', async (_label, seed) => {
    await seed();

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 0, failed: 0 });
    expect(mockDeliver).not.toHaveBeenCalled();
    expect(repos.reminderDeliveries.rows).toHaveLength(0);
  });

  it('sends the same schedules when visible, open and personal', async () => {
    await debt(null, SCHEDULE);
    const fee = await provider(null, SCHEDULE);
    await oneOff(fee.id);

    await expect(sweep()).resolves.toMatchObject({ processed: 1, sent: 3, failed: 0 });
  });
});
