import type { INestApplication } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import { BankModule } from '../../../src/bank/bank.module.js';
import {
  ADMIN,
  ALICE,
  ALICE_ORG,
  type BankTestApp,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, ownerKeysIn, seedOrgRoles, UNIFORM_404 } from '../../support/bank/owner-matrix.js';
import { createPair, createSchedule, scheduleBody, schedulePath } from '../../support/bank/transfer-schedules/transfer-schedules-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transfer-schedules/transfer-schedule.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-schedule.query.js'));

// List, detail, ownership and roles, cache headers and lazy loading.

describe('bank transfer schedule reads (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: BankTestApp['seedMembership'];

  beforeEach(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterEach(async () => {
    await app.close();
  });

  const get = (path: string, user = ALICE, admin = false) => send(app, 'get', path, user, undefined, admin);
  const create = async (user: string, orgId: number | null = null) =>
    createSchedule(app, user, orgId, scheduleBody(await createPair(app, user, orgId)));

  it('loads the lazy BankModule on the first request', async () => {
    const count = (): number =>
      [...app.get(ModulesContainer).values()].filter((moduleRef) => moduleRef.metatype === BankModule).length;
    expect(count()).toBe(0);

    await get(schedulePath()).expect(200);

    expect(count()).toBe(1);
  });

  it('lists by status then id, only the context\'s schedules, as user-scoped', async () => {
    const stopped = await create(ALICE);
    const active = await create(ALICE);
    const paused = await create(ALICE);
    await create(ALICE, ALICE_ORG);
    await create(BOB);
    await repos.transferSchedules.update({ id: stopped.id }, { status: 'stopped' });
    await repos.transferSchedules.update({ id: paused.id }, { status: 'paused' });

    const response = await get(schedulePath()).expect(200);

    expect(response.body.transfer_schedules.map(({ id }: { id: number }) => id)).toEqual([active.id, paused.id, stopped.id]);
    expect(response.body.transfer_schedules[1].next_occurrence).toBeNull();
    expect(response.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 3 });
    expect(response.headers['x-cache-allow']).toBe('true');
    expect(response.headers['x-skip-cache']).toBeUndefined();
    expect(ownerKeysIn(response.body)).toEqual([]);
  });

  it('pages at 50 and rejects a bad page', async () => {
    await create(ALICE);
    const [row] = repos.transferSchedules.rows;
    for (let i = 0; i < 50; i++) {
      await repos.transferSchedules.save(repos.transferSchedules.create({ ...row, id: undefined }));
    }

    const second = await get(`${schedulePath()}?page=2`).expect(200);

    expect(second.body.transfer_schedules).toHaveLength(1);
    expect(second.body.pagination).toMatchObject({ page: 2, total_pages: 2, total_count: 51 });
    await get(`${schedulePath()}?page=0`).expect(400);
  });

  it('shows why a schedule is blocked now', async () => {
    const { id } = await create(ALICE);
    const source = repos.transferSchedules.rows[0].sourceAccountId;
    await send(app, 'post', `/bank/accounts/${source}/archive.json`, ALICE).expect(200);

    const response = await get(schedulePath(null, `/${id}`)).expect(200);

    expect(response.body.transfer_schedule).toMatchObject({
      blocked_reason: 'account_archived',
      source_account: { id: source, archived: true },
    });
  });

  it('answers the uniform 404 for unknown, malformed, foreign and wrong-context ids', async () => {
    const mine = await create(ALICE);
    const orgs = await create(ALICE, ALICE_ORG);
    const bobs = await create(BOB);
    const cases: Array<[string, string, boolean]> = [
      [schedulePath(null, '/999999'), ALICE, false],
      [schedulePath(null, '/abc'), ALICE, false],
      [schedulePath(null, `/${bobs.id}`), ALICE, false],
      [schedulePath(null, `/${orgs.id}`), ALICE, false],
      [schedulePath(ALICE_ORG, `/${mine.id}`), ALICE, false],
      [schedulePath(BOB_ORG), ALICE, false],
      [schedulePath(null, `/${mine.id}`), ADMIN, true],
      [schedulePath(ALICE_ORG, `/${orgs.id}`), ADMIN, true],
    ];

    for (const [path, user, admin] of cases) {
      const response = await get(path, user, admin).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    }
  });

  it.each(Object.entries(ORG_MEMBERS))('lets an organization %s read and create', async (_role, user) => {
    const pair = await createPair(app, ALICE, ALICE_ORG);

    const { id } = await createSchedule(app, user, ALICE_ORG, scheduleBody(pair));

    await get(schedulePath(ALICE_ORG), user).expect(200);
    await get(schedulePath(ALICE_ORG, `/${id}`), user).expect(200);
  });
});
