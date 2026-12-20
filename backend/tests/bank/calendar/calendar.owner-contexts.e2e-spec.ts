import type { INestApplication } from '@nestjs/common';
import type { Body } from '../../support/bank/bank-e2e.js';
import {
  ADMIN,
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  NOT_FOUND_BODY,
  send,
} from '../../support/bank/build-bank-test-app.js';
import { calendarE2e, clearRepos, JANUARY } from '../../support/bank/calendar/calendar-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// The owner-context matrix of the calendar and overdue routes (bills.md, *Routes and permissions*).

describe('calendar (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { source, debt, calendar, overdue } = calendarE2e(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => clearRepos(repos));

  afterAll(async () => {
    await app.close();
  });

  describe('owner contexts', () => {
    it('never shows organization bills on the Personal calendar, nor personal ones on the organization\'s', async () => {
      const personal = await debt(null);
      const organization = await debt(ALICE_ORG);
      await source(null, 'debt', { due_day: 10, bills_from: '2026-01-01' }, {}, BOB);
      await source(BOB_ORG, 'debt', { due_day: 10, bills_from: '2026-01-01' }, {}, BOB);

      const ids = async (orgId: number | null) =>
        (await calendar(orgId).expect(200)).body.occurrences.map((row: Body) => (row.source_account as Body).id);
      const overdueIds = async (orgId: number | null) =>
        (await overdue(orgId).expect(200)).body.occurrences.map((row: Body) => (row.source_account as Body).id);

      expect(await ids(null)).toEqual([personal.id]);
      expect(await ids(ALICE_ORG)).toEqual([organization.id]);
      expect(new Set(await overdueIds(null))).toEqual(new Set([personal.id]));
      expect(new Set(await overdueIds(ALICE_ORG))).toEqual(new Set([organization.id]));
    });

    it.each([
      ['a non-member :orgId', ALICE, false, BOB_ORG],
      ['a global admin who is not a member', ADMIN, true, ALICE_ORG],
    ])('answers the uniform 404 for %s on both routes', async (_label, user, admin, orgId) => {
      const calendarResponse = await send(app, 'get', `${base(orgId)}/calendar.json?${JANUARY}`, user, undefined, admin).expect(404);
      const overdueResponse = await send(app, 'get', `${base(orgId)}/calendar/overdue.json`, user, undefined, admin).expect(404);

      expect(calendarResponse.body).toEqual(NOT_FOUND_BODY);
      expect(overdueResponse.body).toEqual(NOT_FOUND_BODY);
    });

    it('shows a global admin only their own (empty) Personal calendar', async () => {
      await debt(null);

      const response = await send(app, 'get', `/bank/calendar.json?${JANUARY}`, ADMIN, undefined, true).expect(200);

      expect(response.body).toEqual({ occurrences: [], totals: [] });
    });

    it('never shows Alice\'s personal bills to Bob', async () => {
      await debt(null);

      expect((await calendar(null, JANUARY, BOB).expect(200)).body.occurrences).toEqual([]);
    });
  });
});
