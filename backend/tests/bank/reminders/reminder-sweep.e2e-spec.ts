import type { INestApplication } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import request from 'supertest';
import { BankModule } from '../../../src/bank/bank.module.js';
import { BankReminderSweepModule } from '../../../src/bank/reminders/reminder-sweep.module.js';
import { ALICE, BOB, buildBankTestApp, createAccount, NOT_FOUND_BODY, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { mockRecipients } from '../../support/bank/reminders/fake-auth.module.js';
import { mockDeliver } from '../../support/bank/reminders/fake-mail.module.js';

jest.mock('../../../src/auth/auth.module.js', () => jest.requireActual('../../support/bank/reminders/fake-auth.module.js'));
jest.mock('../../../src/mail/mail.module.js', () => jest.requireActual('../../support/bank/reminders/fake-mail.module.js'));
jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

const SECRET = 'sweep-secret-of-at-least-32-characters';
const PATH = '/bank/reminders/sweep.json';
const isoDay = (offset: number): string => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

describe('bank reminder sweep (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let output: string[];

  const start = async (config: Record<string, string> = {
    WARD_REMINDER_SWEEP_SECRET: SECRET, FRONTEND_BASE_URL: 'https://app.example', WARD_LOG_LEVEL: 'debug',
  }) => {
    ({ app, repos } = await buildBankTestApp(config));
  };
  const loaded = (): number => [...app.get(ModulesContainer).values()]
    .filter(({ metatype }) => metatype === BankModule || metatype === BankReminderSweepModule).length;
  const sweep = (secret?: string) => {
    const req = request(app.getHttpServer()).post(PATH);
    return secret === undefined ? req : req.set('X-Ward-Sweep-Secret', secret);
  };

  beforeEach(() => {
    output = [];
    for (const level of ['debug', 'info', 'warn', 'error'] as const) {
      jest.spyOn(console, level).mockImplementation((...args) => {
        output.push(JSON.stringify(args));
      });
    }
    mockDeliver.mockReset().mockResolvedValue({ messageId: 'id' });
    mockRecipients.clear();
    mockRecipients.set(Number(ALICE), 'alice@example.com').set(Number(BOB), 'bob@example.com');
  });

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  // A provider with a one-off bill due tomorrow, and reminders enabled.
  const seed = async (user: string, description: string) => {
    const provider = await createAccount(app, user, null, { type: 'provider_expense', name: `${description} provider` });
    await repos.bills.save(repos.bills.create({
      providerAccountId: provider.id, kind: 'one_off', description, notes: 'private notes', dueDate: isoDay(1),
      expectedAmount: 5000n, payingAccountId: null,
    }));
    await send(app, 'patch', '/bank/reminders.json', user, { enabled: true }).expect(200);
  };

  it.each([
    ['no secret header', undefined],
    ['a wrong secret', 'wrong-secret-of-at-least-32-characters'],
  ])('answers the uniform 404 for %s, loading nothing', async (_label, secret) => {
    await start();

    const response = await sweep(secret).expect(404);

    expect(response.body).toEqual(NOT_FOUND_BODY);
    expect(loaded()).toBe(0);
  });

  it('answers 404 while the secret is unset', async () => {
    await start({});

    await sweep(SECRET).expect(404);

    expect(loaded()).toBe(0);
  });

  it('sends each owner its own bill once and answers counts only', async () => {
    await start();
    await seed(ALICE, 'Alice water');
    await seed(BOB, 'Bob power');

    const response = await sweep(SECRET).send({ anything: 'ignored' }).expect(200);

    expect(response.body).toEqual({
      processed: 2, sent: 2, failed: 0, skipped_mail_disabled: false, has_more: false, in_app_created: 0, in_app_failed: 0,
    });
    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-cache-invalidate']).toBeUndefined();
    const mails = mockDeliver.mock.calls.map(([message]) => message);
    expect(mails.map(({ to }) => to)).toEqual(['alice@example.com', 'bob@example.com']);
    expect(mails[0].subject).toBe('Ward: a bill is due soon');
    expect(mails[0].text).toContain('Bill: Alice water');
    expect(mails[0].text).toContain('https://app.example/#/bank/calendar');
    expect(mails[0].text).not.toContain('Bob');
    expect(mails[0].text).not.toContain('private notes');
    expect((await sweep(SECRET).expect(200)).body).toMatchObject({ processed: 0, sent: 0 });
  });

  it('records failures and keeps addresses, bills and the secret out of the logs', async () => {
    await start();
    await seed(ALICE, 'Alice water');
    await seed(BOB, 'Bob power');
    mockRecipients.delete(Number(BOB));
    mockDeliver.mockRejectedValue(new Error('rejected recipients: alice@example.com'));

    const response = await sweep(SECRET).expect(200);

    expect(response.body).toMatchObject({ processed: 2, sent: 0, failed: 2 });
    expect(repos.reminderDeliveries.rows.map(({ lastErrorCode }) => lastErrorCode))
      .toEqual(['mail_failed', 'recipient_unavailable']);
    const logs = output.join('\n');
    expect(logs).toContain('mail send failed');
    for (const secret of ['alice@example.com', 'Alice water', 'private notes', SECRET]) {
      expect(logs).not.toContain(secret);
    }
  });

  it('loads the lazy modules once', async () => {
    await start();

    await sweep(SECRET).expect(200);
    await sweep(SECRET).expect(200);

    expect(loaded()).toBe(2);
  });
});
