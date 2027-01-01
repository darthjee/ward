import type { INestApplication } from '@nestjs/common';
import { ALICE, ALICE_ORG, BOB, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { createPair, createSchedule, scheduleBody, schedulePath } from '../../support/bank/transfer-schedules/transfer-schedules-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transfer-schedules/transfer-schedule.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-schedule.query.js'));

// Create: field rules, check order (400 → 422 → 409), amounts and the schedule limit.

describe('bank transfer schedule create (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let pair: { source: number; destination: number };

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2027-01-01T12:00:00Z'));
    ({ app, repos } = await buildBankTestApp());
    pair = await createPair(app, ALICE);
  }, 30_000);

  afterEach(async () => {
    jest.useRealTimers();
    await app.close();
  });

  const post = (body: object, orgId: number | null = null) => send(app, 'post', schedulePath(orgId), ALICE, body);

  it('answers the full response, with derived fields and no owner or internal field', async () => {
    const response = await post(scheduleBody(pair, { description: '  Savings  ', notes: '   ' })).expect(201);

    expect(response.body.transfer_schedule).toEqual({
      id: expect.any(Number),
      source_account: { id: pair.source, name: expect.any(String), type: 'regular', archived: false },
      destination_account: { id: pair.destination, name: expect.any(String), type: 'regular', archived: false },
      amount: '150.00',
      currency: 'BRL',
      description: 'Savings',
      notes: null,
      frequency: 'monthly',
      due_day: 5,
      due_month: null,
      starts_on: '2027-01-01',
      ends_on: null,
      status: 'active',
      next_occurrence: { nominal_date: '2027-01-05', effective_date: '2027-01-05' },
      blocked_reason: null,
      created_at: expect.any(String),
      updated_at: expect.any(String),
    });
    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['x-cache-invalidate']).toBe('/bank');
    expect(repos.transferSchedules.rows[0]).toMatchObject({ eligibleFrom: '2027-01-01', amount: 15000n, lastSweptOn: null });
  });

  it('creates a yearly schedule under an organization, invalidating its prefix', async () => {
    const orgPair = await createPair(app, ALICE, ALICE_ORG);

    const response = await post(scheduleBody(orgPair, { frequency: 'yearly', due_month: 2, due_day: 29, ends_on: '2029-01-01' }), ALICE_ORG)
      .expect(201);

    expect(response.headers['x-cache-invalidate']).toBe(`/orgs/${ALICE_ORG}/bank`);
    expect(response.body.transfer_schedule).toMatchObject({
      due_month: 2,
      ends_on: '2029-01-01',
      next_occurrence: { nominal_date: '2027-02-28', effective_date: '2027-03-01' },
    });
  });

  it.each([
    ['no source', { source_account_id: undefined }],
    ['a zero destination', { destination_account_id: 0 }],
    ['a string id', { source_account_id: '1' }],
    ['a numeric amount', { amount: 150 }],
    ['a negative amount', { amount: '-1' }],
    ['a zero amount', { amount: '0.00' }],
    ['a non-decimal amount', { amount: 'abc' }],
    ['too many decimals', { amount: '1.001' }],
    ['an amount over the cap', { amount: '100000000001' }],
    ['a long description', { description: 'a'.repeat(256) }],
    ['long notes', { notes: 'a'.repeat(2001) }],
    ['an unknown frequency', { frequency: 'weekly' }],
    ['no due day', { due_day: undefined }],
    ['due day 32', { due_day: 32 }],
    ['due month 13', { frequency: 'yearly', due_month: 13 }],
    ['a yearly schedule without a month', { frequency: 'yearly' }],
    ['a monthly schedule with a month', { due_month: 3 }],
    ['a null start', { starts_on: null }],
    ['an unreal start', { starts_on: '2027-02-30' }],
    ['an end before the start', { starts_on: '2027-02-01', ends_on: '2027-01-31' }],
    ['a status', { status: 'paused' }],
    ['an owner field', { user_id: 8 }],
  ])('answers 400 VALIDATION_FAILED for %s', async (_label, fields) => {
    const response = await post(scheduleBody(pair, fields)).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(repos.transferSchedules.rows).toEqual([]);
  });

  it('answers 422 TRANSFER_SAME_ACCOUNT', async () => {
    const response = await post(scheduleBody({ source: pair.source, destination: pair.source })).expect(422);

    expect(response.body.error.code).toBe('TRANSFER_SAME_ACCOUNT');
  });

  it('answers one uniform ACCOUNT_NOT_FOUND, also for an over-precise amount of a foreign or unknown source', async () => {
    const foreign = (await createAccount(app, BOB, null)).id;
    const provider = (await createAccount(app, ALICE, null, { type: 'provider_expense' })).id;
    const card = (await createAccount(app, ALICE, null, { type: 'credit_card' })).id;
    const archived = (await createAccount(app, ALICE, null)).id;
    await send(app, 'post', `/bank/accounts/${archived}/archive.json`, ALICE).expect(200);
    const bodies = [
      { source: foreign, destination: pair.destination },
      { source: 999999, destination: pair.destination },
      { source: provider, destination: pair.destination },
      { source: pair.source, destination: foreign },
      { source: pair.source, destination: card },
      { source: pair.source, destination: archived },
    ];

    for (const accounts of bodies) {
      const amount = accounts.source === pair.source ? '1.00' : '1.001';
      const response = await post(scheduleBody(accounts, { amount })).expect(422);

      expect(response.body.error).toEqual({ code: 'ACCOUNT_NOT_FOUND', message: 'account not found' });
    }
  });

  it('answers 422 CURRENCY_MISMATCH, then 409 ACCOUNT_ARCHIVED for an archived source', async () => {
    const dollars = (await createAccount(app, ALICE, null, { currency: 'USD' })).id;

    const mismatch = await post(scheduleBody({ source: pair.source, destination: dollars })).expect(422);
    await send(app, 'post', `/bank/accounts/${pair.source}/archive.json`, ALICE).expect(200);
    const archived = await post(scheduleBody(pair)).expect(409);

    expect(mismatch.body.error.code).toBe('CURRENCY_MISMATCH');
    expect(archived.body.error.code).toBe('ACCOUNT_ARCHIVED');
  });

  it('caps the non-stopped schedules of one owner at 100', async () => {
    const first = await createSchedule(app, ALICE, null, scheduleBody(pair));
    const [row] = repos.transferSchedules.rows;
    for (let i = 0; i < 99; i++) {
      await repos.transferSchedules.save(repos.transferSchedules.create({ ...row, id: undefined, status: 'paused' }));
    }

    const refused = await post(scheduleBody(pair)).expect(409);
    expect(refused.body.error.code).toBe('TRANSFER_SCHEDULE_LIMIT');

    await createSchedule(app, ALICE, ALICE_ORG, scheduleBody(await createPair(app, ALICE, ALICE_ORG)));
    await repos.transferSchedules.update({ id: first.id }, { status: 'stopped' });
    await post(scheduleBody(pair)).expect(201);
  });
});
