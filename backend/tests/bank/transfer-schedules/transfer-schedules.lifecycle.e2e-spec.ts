import type { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import {
  ALICE,
  ALICE_ORG,
  beforeNextTransaction,
  BOB,
  buildBankTestApp,
  createAccount,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { mysqlError } from '../../support/bank/in-memory/in-memory-where.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403, UNIFORM_404 } from '../../support/bank/owner-matrix.js';
import { createPair, createSchedule, scheduleBody, schedulePath } from '../../support/bank/transfer-schedules/transfer-schedules-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transfer-schedules/transfer-schedule.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-schedule.query.js'));

// Edit, states, delete and account deletion.

describe('bank transfer schedule lifecycle (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let pair: { source: number; destination: number };
  let id: number;

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] });
    jest.setSystemTime(new Date('2027-01-01T12:00:00Z'));
    const built = await buildBankTestApp();
    ({ app, repos } = built);
    seedOrgRoles(built.seedMembership);
    pair = await createPair(app, ALICE);
    ({ id } = await createSchedule(app, ALICE, null, scheduleBody(pair, { starts_on: '2027-01-01' })));
    await repos.transferSchedules.update({ id }, { lastSweptOn: '2027-01-02' });
    jest.setSystemTime(new Date('2027-01-03T12:00:00Z'));
  }, 30_000);

  afterEach(async () => {
    jest.useRealTimers();
    await app.close();
  });

  const path = (suffix = '', orgId: number | null = null): string => schedulePath(orgId, `/${id}${suffix}`);
  const patch = (body: object) => send(app, 'patch', path(), ALICE, body);
  const act = (action: string) => send(app, 'post', path(`/${action}`), ALICE);
  const row = () => repos.transferSchedules.rows.find((candidate) => candidate.id === id)!;
  const archive = (accountId: number) => send(app, 'post', `/bank/accounts/${accountId}/archive.json`, ALICE).expect(200);
  const codeOf = async (request: ReturnType<typeof patch>, status: number) => (await request.expect(status)).body.error.code;

  describe('edit', () => {
    it('changes texts, amount and ends_on without moving the floor, clearing the sweep cursor', async () => {
      const response = await patch({ amount: '2', description: 'x', notes: null, ends_on: '2027-12-31' }).expect(200);

      expect(response.body.transfer_schedule).toMatchObject({ amount: '2.00', description: 'x', ends_on: '2027-12-31' });
      expect(response.headers['x-cache-invalidate']).toBe('/bank');
      expect(response.headers['x-skip-cache']).toBe('true');
      expect(row()).toMatchObject({ eligibleFrom: '2027-01-01', lastSweptOn: null, amount: 200n });

      const cleared = await patch({ description: ' ', ends_on: null }).expect(200);
      expect(cleared.body.transfer_schedule).toMatchObject({ description: null, ends_on: null });
    });

    it.each([
      ['due_day', { due_day: 7 }],
      ['starts_on', { starts_on: '2027-01-02' }],
    ])('moves the floor when %s changes', async (_field, body) => {
      await patch(body).expect(200);

      expect(row().eligibleFrom).toBe('2027-01-03');
    });

    it('keeps the floor when a recurrence field is sent unchanged', async () => {
      await patch({ due_day: 5, starts_on: '2027-01-01' }).expect(200);

      expect(row().eligibleFrom).toBe('2027-01-01');
    });

    it('moves the floor on a due_month change of a yearly schedule', async () => {
      const yearly = await createSchedule(app, ALICE, null, scheduleBody(pair, { frequency: 'yearly', due_month: 3 }));
      jest.setSystemTime(new Date('2027-01-04T12:00:00Z'));

      await send(app, 'patch', schedulePath(null, `/${yearly.id}`), ALICE, { due_month: 4 }).expect(200);

      expect(repos.transferSchedules.rows.find((candidate) => candidate.id === yearly.id)!.eligibleFrom).toBe('2027-01-04');
    });

    it.each([
      ['an empty body', {}],
      ['a frequency', { frequency: 'yearly' }],
      ['a status', { status: 'paused' }],
      ['a due_month on a monthly schedule', { due_month: 2 }],
      ['ends_on before the stored starts_on', { ends_on: '2026-12-31' }],
      ['a null amount', { amount: null }],
      ['too many decimals', { amount: '1.001' }],
      ['a null due_day', { due_day: null }],
    ])('answers 400 for %s', async (_label, body) => {
      expect(await codeOf(patch(body), 400)).toBe('VALIDATION_FAILED');
    });

    it('validates accounts only when amount or an account id is sent', async () => {
      await archive(pair.source);

      await patch({ notes: 'still editable', ends_on: '2028-01-01' }).expect(200);
      expect(await codeOf(patch({ amount: '1' }), 409)).toBe('ACCOUNT_ARCHIVED');
      expect(await codeOf(patch({ destination_account_id: pair.destination }), 409)).toBe('ACCOUNT_ARCHIVED');
    });

    it('answers 422 on the resulting pair', async () => {
      const foreign = (await createAccount(app, BOB, null)).id;

      expect(await codeOf(patch({ destination_account_id: pair.source }), 422)).toBe('TRANSFER_SAME_ACCOUNT');
      expect(await codeOf(patch({ destination_account_id: foreign }), 422)).toBe('ACCOUNT_NOT_FOUND');
      expect(await codeOf(patch({ source_account_id: foreign, amount: '1.001' }), 422)).toBe('ACCOUNT_NOT_FOUND');
    });

    it('saves a new currency only with amount', async () => {
      const source = (await createAccount(app, ALICE, null, { currency: 'USD' })).id;
      const destination = (await createAccount(app, ALICE, null, { currency: 'USD' })).id;
      const accounts = { source_account_id: source, destination_account_id: destination };

      expect(await codeOf(patch(accounts), 422)).toBe('CURRENCY_MISMATCH');
      const response = await patch({ ...accounts, amount: '150.00' }).expect(200);

      expect(response.body.transfer_schedule).toMatchObject({ currency: 'USD', amount: '150.00', blocked_reason: null });
    });

    it('refreshes the currency of accounts that changed theirs', async () => {
      await repos.accounts.update({ id: pair.source }, { currency: 'USD' });
      await repos.accounts.update({ id: pair.destination }, { currency: 'USD' });

      expect(await codeOf(patch({ source_account_id: pair.source }), 422)).toBe('CURRENCY_MISMATCH');
      const response = await patch({ amount: '1' }).expect(200);

      expect(response.body.transfer_schedule).toMatchObject({ currency: 'USD', blocked_reason: null });
    });
  });

  describe('states', () => {
    it('pauses and resumes, moving the floor only on a real resume', async () => {
      await act('resume').expect(200);
      expect(row()).toMatchObject({ status: 'active', eligibleFrom: '2027-01-01', lastSweptOn: '2027-01-02' });

      expect((await act('pause').expect(200)).body.transfer_schedule).toMatchObject({ status: 'paused', next_occurrence: null });
      await act('pause').expect(200);
      expect(row()).toMatchObject({ eligibleFrom: '2027-01-01', lastSweptOn: '2027-01-02' });

      const resumed = await act('resume').expect(200);

      expect(resumed.headers['x-cache-invalidate']).toBe('/bank');
      expect(row()).toMatchObject({ status: 'active', eligibleFrom: '2027-01-03', lastSweptOn: null });
    });

    it.each(['active', 'paused'] as const)('stops from %s, terminally', async (status) => {
      await repos.transferSchedules.update({ id }, { status });

      await act('stop').expect(200);
      await act('stop').expect(200);

      expect(row().status).toBe('stopped');
      const refused = [() => act('pause'), () => act('resume'), () => patch({ notes: 'x' }), () => patch({ amount: '1' })];
      for (const request of refused) {
        expect(await codeOf(request(), 409)).toBe('SCHEDULE_STOPPED');
      }
      expect(await codeOf(patch({ due_month: 2 }), 400)).toBe('VALIDATION_FAILED');
      expect(await codeOf(patch({ destination_account_id: pair.source }), 422)).toBe('TRANSFER_SAME_ACCOUNT');
    });
  });

  describe('delete', () => {
    it('removes the schedule and its occurrence rows', async () => {
      await repos.transferOccurrences.save(repos.transferOccurrences.create({ scheduleId: id, nominalDate: '2027-01-05', periodKey: '2027-01' }));

      const response = await send(app, 'delete', path(), ALICE).expect(204);

      expect(response.headers['x-cache-invalidate']).toBe('/bank');
      expect(repos.transferSchedules.rows).toEqual([]);
      expect(repos.transferOccurrences.rows).toEqual([]);
    });

    it.each(['source', 'destination'] as const)('happens with the %s account', async (side) => {
      await send(app, 'delete', `/bank/accounts/${pair[side]}.json`, ALICE).expect(204);

      expect(repos.transferSchedules.rows).toEqual([]);
    });

  });

  it('answers 409 CONCURRENT_UPDATE on a lock timeout', async () => {
    beforeNextTransaction(app, () => { throw mysqlError('ER_LOCK_WAIT_TIMEOUT'); });

    expect(await codeOf(patch({ notes: 'x' }), 409)).toBe('CONCURRENT_UPDATE');
  });

  it('answers the uniform 404 on every write to a foreign or unknown schedule', async () => {
    const bobs = (await createSchedule(app, BOB, null, scheduleBody(await createPair(app, BOB)))).id;

    const { manager } = app.get<{ manager: { transaction: () => unknown } }>(getDataSourceToken());
    const transaction = jest.spyOn(manager, 'transaction');
    const lockingRead = jest.spyOn(repos.transferSchedules, 'findOne');

    for (const target of [bobs, 999999]) {
      const post = (suffix: string) => send(app, 'post', schedulePath(null, `/${target}${suffix}`), ALICE);
      const writes = [
        () => send(app, 'patch', schedulePath(null, `/${target}`), ALICE, { notes: 'x' }),
        () => send(app, 'delete', schedulePath(null, `/${target}`), ALICE),
        () => post('/pause'),
        () => post('/resume'),
        () => post('/stop'),
        () => post('/occurrences/2027-01-05/skip'),
        () => send(app, 'delete', schedulePath(null, `/${target}/occurrences/2027-01-05/skip`), ALICE),
      ];
      for (const write of writes) {
        expect(withoutTimestamp(await write().expect(404))).toEqual(UNIFORM_404);
      }
    }

    expect(transaction).not.toHaveBeenCalled();
    expect(lockingRead).not.toHaveBeenCalled();
  });

  it('lets an organization user edit and change state, and only an admin delete', async () => {
    const orgPair = await createPair(app, ALICE, ALICE_ORG);
    const { id: orgId } = await createSchedule(app, ALICE, ALICE_ORG, scheduleBody(orgPair));
    const target = (suffix = ''): string => schedulePath(ALICE_ORG, `/${orgId}${suffix}`);
    const user = ORG_MEMBERS.user;

    await send(app, 'patch', target(), user, { notes: 'x' }).expect(200);
    for (const action of ['pause', 'resume', 'stop']) {
      await send(app, 'post', target(`/${action}`), user).expect(200);
    }
    expect(withoutTimestamp(await send(app, 'delete', target(), user).expect(403))).toEqual(UNIFORM_403);
    await send(app, 'delete', target(), ORG_MEMBERS.admin).expect(204);
  });
});
