import type { INestApplication } from '@nestjs/common';
import type { TransferOccurrence } from '../../../src/bank/entities/transfer-occurrence.entity.js';
import { ALICE, ALICE_ORG, BOB, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403, UNIFORM_404 } from '../../support/bank/owner-matrix.js';
import { createPair, createSchedule, scheduleBody, schedulePath } from '../../support/bank/transfer-schedules/transfer-schedules-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transfer-schedules/transfer-schedule.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-schedule.query.js'));
jest.mock('../../../src/bank/transfer-schedules/transfer-occurrence.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-occurrence.query.js'));

// Occurrence history, skip and unskip. The schedule is due on the 10th; today is 2027-03-12.

describe('bank transfer schedule occurrences (e2e)', () => {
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
    ({ id } = await createSchedule(app, ALICE, null, scheduleBody(pair, { due_day: 10 })));
    jest.setSystemTime(new Date('2027-03-12T12:00:00Z'));
  }, 30_000);

  afterEach(async () => {
    jest.useRealTimers();
    await app.close();
  });

  const path = (suffix: string, orgId: number | null = null): string => schedulePath(orgId, `/${id}${suffix}`);
  const skip = (date: string) => send(app, 'post', path(`/occurrences/${date}/skip`), ALICE);
  const unskip = (date: string) => send(app, 'delete', path(`/occurrences/${date}/skip`), ALICE);
  const list = async (query = '') => (await send(app, 'get', `${path('/occurrences')}${query}`, ALICE).expect(200)).body;
  const codeOf = async (request: ReturnType<typeof skip>, status: number) => (await request.expect(status)).body.error.code;
  const seed = (fields: Partial<TransferOccurrence>) => repos.transferOccurrences.save(repos.transferOccurrences.create({
    scheduleId: id,
    nominalDate: '2027-03-10',
    effectiveDate: '2027-03-10',
    periodKey: '2027-03',
    state: 'generated',
    ...fields,
  }));

  describe('skip', () => {
    it('records the occurrence once, moving next_occurrence on', async () => {
      const first = await skip('2027-03-10').expect(200);
      const again = await skip('2027-03-10').expect(200);
      const schedule = await send(app, 'get', path(''), ALICE).expect(200);

      expect(first.body.occurrence).toEqual({
        nominal_date: '2027-03-10', effective_date: '2027-03-10', state: 'skipped', reason: null, transfer_id: null, source_account: null,
      });
      expect(first.headers['x-cache-invalidate']).toBe('/bank');
      expect(again.body).toEqual(first.body);
      expect(repos.transferOccurrences.rows).toHaveLength(1);
      expect(schedule.body.transfer_schedule.next_occurrence.nominal_date).toBe('2027-04-10');
    });

    it('turns a failed row into skipped with the current dates, keeping its attempts', async () => {
      await seed({ nominalDate: '2027-03-08', state: 'failed', reason: 'write_failed', attemptCount: 2, failedOn: '2027-03-08' });

      const response = await skip('2027-03-10').expect(200);

      expect(response.body.occurrence).toMatchObject({ nominal_date: '2027-03-10', state: 'skipped', reason: null });
      expect(repos.transferOccurrences.rows).toHaveLength(1);
      expect(repos.transferOccurrences.rows[0]).toMatchObject({ attemptCount: 2 });
    });

    it.each(['generated', 'suppressed', 'skipped'] as const)('gives no second row to a period already %s, after a due-day edit', async (state) => {
      await seed({ state });
      await send(app, 'patch', path(''), ALICE, { due_day: 20 }).expect(200);

      expect(await codeOf(skip('2027-03-20'), 409)).toBe('OCCURRENCE_ALREADY_RECORDED');
      expect(repos.transferOccurrences.rows).toHaveLength(1);
    });

    it.each([
      ['not a nominal date', '2027-03-11'],
      ['older than the late window', '2027-02-10'],
      ['more than 366 days ahead', '2028-04-10'],
    ])('answers 422 for a date %s', async (_label, date) => {
      expect(await codeOf(skip(date), 422)).toBe('INVALID_OCCURRENCE');
    });

    it('is allowed while paused, not once stopped', async () => {
      await send(app, 'post', path('/pause'), ALICE).expect(200);
      await skip('2027-04-10').expect(200);
      await send(app, 'post', path('/stop'), ALICE).expect(200);

      expect(await codeOf(skip('2027-05-10'), 409)).toBe('SCHEDULE_STOPPED');
      expect(await codeOf(unskip('2027-04-10'), 409)).toBe('SCHEDULE_STOPPED');
    });

    it.each(['abc', '2027-02-30'])('answers 404 for the date %s', async (date) => {
      expect(withoutTimestamp(await skip(date).expect(404))).toEqual(UNIFORM_404);
      expect(withoutTimestamp(await unskip(date).expect(404))).toEqual(UNIFORM_404);
    });

    it('maps a duplicate-key clash to 409', async () => {
      await seed({ nominalDate: '2027-04-10', periodKey: '2027-99', state: 'skipped' });

      expect(await codeOf(skip('2027-04-10'), 409)).toBe('OCCURRENCE_ALREADY_RECORDED');
    });
  });

  describe('unskip', () => {
    it('removes a skipped row from today on and clears the sweep cursor', async () => {
      await skip('2027-04-10').expect(200);
      await repos.transferSchedules.update({ id }, { lastSweptOn: '2027-03-12' });

      const response = await unskip('2027-04-10').expect(204);

      expect(response.headers['x-cache-invalidate']).toBe('/bank');
      expect(repos.transferOccurrences.rows).toEqual([]);
      expect(repos.transferSchedules.rows[0].lastSweptOn).toBeNull();
    });

    it('refuses a past date, a missing row and a row in another state', async () => {
      await skip('2027-03-10').expect(200);
      await seed({ nominalDate: '2027-04-10', periodKey: '2027-04' });

      for (const date of ['2027-03-10', '2027-05-10', '2027-04-10']) {
        expect(await codeOf(unskip(date), 409)).toBe('OCCURRENCE_NOT_SKIPPED');
      }
    });
  });

  describe('history', () => {
    it('lists newest first with the account the pair was taken from, also after a source edit', async () => {
      const transfer = await send(app, 'post', `/bank/accounts/${pair.source}/transfers.json`, ALICE, {
        destination_account_id: pair.destination, amount: '1', date: '2027-03-10',
      }).expect(201);
      const transferId = transfer.body.transfer.id;
      await seed({ nominalDate: '2027-02-10', periodKey: '2027-02', transferId });
      await seed({ state: 'suppressed', reason: 'account_archived' });
      const other = await createPair(app, ALICE);
      await send(app, 'patch', path(''), ALICE, { source_account_id: other.source }).expect(200);

      const body = await list();

      expect(body.occurrences).toEqual([
        { nominal_date: '2027-03-10', effective_date: '2027-03-10', state: 'suppressed', reason: 'account_archived', transfer_id: null, source_account: null },
        expect.objectContaining({ nominal_date: '2027-02-10', transfer_id: transferId, source_account: { id: pair.source, type: 'regular' } }),
      ]);
      expect(body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 2 });
    });

    it('pages at 50, checking the page after the schedule', async () => {
      for (let i = 0; i < 51; i++) {
        await seed({ nominalDate: `20${30 + i}-03-10`, periodKey: `20${30 + i}-03` });
      }

      expect((await list('?page=2')).occurrences).toHaveLength(1);
      await send(app, 'get', `${path('/occurrences')}?page=0`, ALICE).expect(400);
      await send(app, 'get', `${path('/occurrences')}?page=0`, BOB).expect(404);
    });
  });

  it('lets every member read, a user skip and only an admin unskip', async () => {
    const orgPair = await createPair(app, ALICE, ALICE_ORG);
    const { id: orgId } = await createSchedule(app, ALICE, ALICE_ORG, scheduleBody(orgPair, { due_day: 20 }));
    const target = (suffix: string): string => schedulePath(ALICE_ORG, `/${orgId}/occurrences${suffix}`);
    const user = ORG_MEMBERS.user;

    await send(app, 'get', target(''), user).expect(200);
    await send(app, 'post', target('/2027-03-20/skip'), user).expect(200);
    expect(withoutTimestamp(await send(app, 'delete', target('/2027-03-20/skip'), user).expect(403))).toEqual(UNIFORM_403);
    await send(app, 'delete', target('/2027-03-20/skip'), ORG_MEMBERS.admin).expect(204);
    await send(app, 'get', target(''), BOB).expect(404);
  });
});
