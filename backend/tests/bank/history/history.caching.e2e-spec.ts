import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { historyE2e, historyPath } from '../../support/bank/history/history-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { isoDay, transactionPath } from '../../support/bank/transactions/transactions-e2e.js';
import { dueDay } from '../../support/bank/transfer-schedules/sweep-due.js';

jest.mock('../../../src/bank/history/history.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-history.query.js'));
jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

const SECRET = 'transfer-sweep-secret-of-32-characters';

// The cache class of the history read and the owner-prefix invalidation that covers it.

describe('investment history caching (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { investment, row, history } = historyE2e(() => app);

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp({ WARD_TRANSFER_SWEEP_SECRET: SECRET }));
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const covers = (header: string, path: string): boolean => header.split(', ').some((prefix) => path.startsWith(`${prefix}/`));

  it.each(CONTEXTS)('is user-scoped and invalidated by %s writes', async (_context, orgId) => {
    const id = await investment(orgId);

    const read = await history(orgId, id).expect(200);
    const created = await send(app, 'post', `${base(orgId)}/accounts/${id}/transactions.json`, ALICE, {
      date: '2026-01-02', amount: '1.00', description: 'Row',
    }).expect(201);
    const path = transactionPath(base(orgId), id, created.body.id as number);
    const edited = await send(app, 'patch', path, ALICE, { classification: 'application' }).expect(200);
    const deleted = await send(app, 'delete', path, ALICE).expect(204);

    expect(read.headers['x-cache-allow']).toBe('true');
    expect(read.headers['x-skip-cache']).toBeUndefined();
    expect(read.headers['x-cache-invalidate']).toBeUndefined();
    expect(read.headers['cache-control']).toBe('private, no-store');

    for (const write of [created, edited, deleted]) {
      expect(covers(write.headers['x-cache-invalidate'], historyPath(orgId, id))).toBe(true);
    }
  });

  it('is invalidated by the scheduled sweep, whose transfer shows up as a cash flow', async () => {
    const { body: source } = await send(app, 'post', '/bank/accounts.json', ALICE, { name: 'Checking' }).expect(201);
    const id = await investment();
    await row(null, id, '2026-01-02', '1.00', 'yield');
    await repos.transferSchedules.save(repos.transferSchedules.create({
      sourceAccountId: source.id as number, destinationAccountId: id, amount: 500n, currency: 'BRL', description: 'Plan',
      notes: null, frequency: 'monthly', dueDay: dueDay(), startsOn: '2000-01-01', eligibleFrom: '2000-01-01', status: 'active',
    }));

    const swept = await request(app.getHttpServer())
      .post('/bank/transfer-schedules/sweep.json')
      .set('X-Ward-Sweep-Secret', SECRET)
      .expect(200);
    const { body } = await history(null, id, `?to=${isoDay(1)}`).expect(200);

    expect(covers(swept.headers['x-cache-invalidate'], historyPath(null, id))).toBe(true);
    expect(body).toMatchObject({ net_cash_flow: '5.00', gain: '1.00', ending_balance: '6.00' });
  });
});
