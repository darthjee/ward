import type { INestApplication } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import request from 'supertest';
import { BankModule } from '../../../src/bank/bank.module.js';
import type { TransferSchedule } from '../../../src/bank/entities/transfer-schedule.entity.js';
import {
  ALICE,
  ALICE_ORG,
  BOB,
  buildBankTestApp,
  createAccount,
  NOT_FOUND_BODY,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { dueDay } from '../../support/bank/transfer-schedules/sweep-due.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

const SECRET = 'transfer-sweep-secret-of-32-characters';
const PATH = '/bank/transfer-schedules/sweep.json';
const NOTHING = { processed: 0, generated: 0, suppressed: 0, failed: 0, has_more: false };

describe('transfer schedule sweep (e2e)', () => {
  let app: INestApplication | undefined;
  let repos: InMemoryBankRepos;
  let output: string[];

  const start = async (config: Record<string, string> = { WARD_TRANSFER_SWEEP_SECRET: SECRET, WARD_LOG_LEVEL: 'debug' }) => {
    ({ app, repos } = await buildBankTestApp(config));
  };
  const loaded = (): number => [...app!.get(ModulesContainer).values()].filter(({ metatype }) => metatype === BankModule).length;
  const sweep = (secret: string | null = SECRET) => {
    const req = request(app!.getHttpServer()).post(PATH);

    return secret === null ? req : req.set('X-Ward-Sweep-Secret', secret);
  };
  const seed = async (user: string, orgId: number | null, fields: Partial<TransferSchedule> = {}) => {
    const source = await createAccount(app!, user, orgId, { name: `Private checking ${Math.random()}` });
    const destination = await createAccount(app!, user, orgId, { name: `Private savings ${Math.random()}` });

    return repos.transferSchedules.save(repos.transferSchedules.create({
      sourceAccountId: source.id, destinationAccountId: destination.id, amount: 98765n, currency: source.currency as string,
      description: 'Private plan', notes: 'private notes', frequency: 'monthly', dueDay: dueDay(), startsOn: '2000-01-01',
      eligibleFrom: '2000-01-01', status: 'active', ...fields,
    }));
  };

  beforeEach(() => {
    output = [];
    for (const level of ['debug', 'info', 'warn', 'error'] as const) {
      jest.spyOn(console, level).mockImplementation((...args) => {
        output.push(JSON.stringify(args));
      });
    }
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    jest.restoreAllMocks();
  });

  it.each([
    ['no secret header', null],
    ['a wrong secret', 'wrong-secret-of-at-least-32-characters'],
  ])('answers the uniform 404 for %s, loading nothing', async (_label, secret) => {
    await start();

    const response = await sweep(secret).expect(404);

    expect(response.body).toEqual(NOT_FOUND_BODY);
    expect(response.headers['x-cache-invalidate']).toBeUndefined();
    expect(loaded()).toBe(0);
  });

  it('answers 404 while the secret is unset, loading nothing', async () => {
    await start({});

    await sweep(SECRET).expect(404);

    expect(loaded()).toBe(0);
  });

  it.each<[string, Record<string, string>]>([
    ['a short secret', { WARD_TRANSFER_SWEEP_SECRET: 'short' }],
    ['the reminder secret', {
      WARD_TRANSFER_SWEEP_SECRET: SECRET, WARD_REMINDER_SWEEP_SECRET: SECRET, FRONTEND_BASE_URL: 'https://app.example',
    }],
  ])('fails boot with %s', async (_label, config) => {
    await expect(buildBankTestApp(config)).rejects.toThrow('WARD_TRANSFER_SWEEP_SECRET');
  });

  it('answers counts only, uncached, ignoring the body, and invalidates nothing without schedules', async () => {
    await start();

    const response = await sweep().send({ anything: 'ignored' }).expect(200);

    expect(response.body).toEqual(NOTHING);
    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-cache-invalidate']).toBeUndefined();
  });

  it('invalidates exactly the personal and organization owners written', async () => {
    await start();
    await seed(ALICE, null);
    await seed(BOB, null);
    await seed(ALICE, ALICE_ORG);
    // Swept but with nothing due: its owner is not invalidated.
    await seed(ALICE, ALICE_ORG, { startsOn: '2999-01-01' });

    const response = await sweep().expect(200);

    expect(response.body).toEqual({ ...NOTHING, processed: 4, generated: 3 });
    expect(response.headers['x-cache-invalidate']).toBe(`/bank, /orgs/${ALICE_ORG}/bank`);
    expect(repos.transfers.rows).toHaveLength(3);
    expect(repos.transactions.rows).toHaveLength(6);
  });

  it('invalidates only the organization when only it was written, and nothing on the next call', async () => {
    await start();
    await seed(ALICE, ALICE_ORG);
    await seed(BOB, null, { dueDay: dueDay(), startsOn: '2999-01-01' });

    const first = await sweep().expect(200);
    const second = await sweep().expect(200);

    expect(first.headers['x-cache-invalidate']).toBe(`/orgs/${ALICE_ORG}/bank`);
    expect(second.body).toEqual(NOTHING);
    expect(second.headers['x-cache-invalidate']).toBeUndefined();
  });

  it('invalidates the owner of a suppressed and of a failed row, leaking nothing', async () => {
    await start();
    const suppressed = await seed(ALICE, ALICE_ORG);
    await repos.accounts.update({ id: suppressed.destinationAccountId }, { archivedAt: new Date() });
    await seed(BOB, null);
    jest.spyOn(repos.transfers, 'save').mockRejectedValue(new Error('Private plan 987.65'));

    const response = await sweep().expect(200);

    expect(response.body).toEqual({ ...NOTHING, processed: 2, suppressed: 1, failed: 1 });
    expect(response.headers['x-cache-invalidate']).toBe(`/orgs/${ALICE_ORG}/bank, /bank`);
    const logs = output.join('\n');
    expect(logs).toContain('schedule_sweep_failed');
    for (const secret of ['Private', 'private notes', '987', SECRET, 'userId', 'organizationId']) {
      expect(logs).not.toContain(secret);
    }
  });
});
