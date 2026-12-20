import type { INestApplication } from '@nestjs/common';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ADMIN, ALICE_ORG, BOB, buildBankTestApp, NOT_FOUND_BODY, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403 } from '../../support/bank/owner-matrix.js';
import { reconciliationClient } from '../../support/bank/reconciliations/reconciliation-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// History, lookup, archived accounts, access and roles of `api/reconciliations.md`, under both
// base paths. The lifecycle routes (start, edit, finish, cancel, undo) live in `reconciliations.e2e-spec.ts`.

describe('reconciliations - access (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    let seedMembership: Parameters<typeof seedOrgRoles>[0];
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const api = () => reconciliationClient(app, orgId);

    describe('history and lookup', () => {
      it('lists the open statement first, newest first, with undoable and transaction_count', async () => {
        const { account, open, finish, ticks, list, transaction } = api();
        const { id } = await account();
        const first = await open(id, '2026-01-31', '1000.00');
        await finish(id, first).expect(200);
        const tx = await transaction(id, '2026-02-10', '25.00');
        const second = await open(id, '2026-02-28', '1025.00');
        await ticks(id, second, { tick: [tx] }).expect(200);
        await finish(id, second).expect(200);

        const finishedOnly = await list(id).expect(200);
        const third = await open(id, '2026-03-31', '1025.00');
        const withOpen = await list(id).expect(200);

        expect(finishedOnly.body.reconciliations.map((row: Record<string, unknown>) => [row.id, row.undoable, row.transaction_count]))
          .toEqual([[second, true, 1], [first, false, 0]]);
        expect(withOpen.body.reconciliations.map((row: Record<string, unknown>) => [row.id, row.status, row.undoable]))
          .toEqual([[third, 'open', false], [second, 'finished', false], [first, 'finished', false]]);
        expect(withOpen.body.reconciliations[1]).toEqual({
          id: second,
          status: 'finished',
          statement_date: '2026-02-28',
          statement_balance: '1025.00',
          reconciled_at: expect.any(String),
          transaction_count: 1,
          undoable: false,
        });
        expect(withOpen.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 3 });
        expect(withOpen.headers['x-cache-allow']).toBe('true');
        expect(withOpen.headers['x-skip-cache']).toBeUndefined();
        expect(withOpen.headers['x-cache-invalidate']).toBeUndefined();
      });

      it('pages 50 per page and answers 400 to a malformed page', async () => {
        const { account, list } = api();
        const { id } = await account();
        for (let month = 0; month < 51; month++) {
          await repos.reconciliations.save(repos.reconciliations.create({
            accountId: id,
            statementDate: new Date(Date.UTC(2020, month, 1)).toISOString().slice(0, 10),
            statementBalance: 0n,
            reconciledAt: new Date(),
          }));
        }

        expect((await list(id, '?page=1').expect(200)).body.reconciliations).toHaveLength(50);
        expect((await list(id, '?page=2').expect(200)).body.reconciliations).toHaveLength(1);
        for (const page of ['0', '-1', 'abc', '1.5']) {
          await list(id, `?page=${page}`).expect(400);
        }
      });

      it('answers 404 to a statement of a sibling account on every route', async () => {
        const { account, open, show, edit, cancel, ticks, finish, undo } = api();
        const { id: mine } = await account();
        const { id: sibling } = await account();
        const statement = await open(sibling, '2026-01-31', '1000.00');

        const responses = [
          await show(mine, statement), await edit(mine, statement, { statement_balance: '1.00' }), await cancel(mine, statement),
          await ticks(mine, statement, { tick: [1] }), await finish(mine, statement), await undo(mine, statement),
        ];

        for (const response of responses) {
          expect(response.status).toBe(404);
          expect(withoutTimestamp(response)).toEqual({ error: NOT_FOUND_BODY.error, statusCode: 404 });
        }
        await show(sibling, statement).expect(200);
      });
    });

    describe('archived accounts', () => {
      it('answers ACCOUNT_ARCHIVED before the state 409s, keeps the GETs, and works again after unarchive', async () => {
        const { account, open, finish, start, show, list, edit, cancel, ticks, undo, archive, unarchive, transaction } = api();
        const { id } = await account();
        const row = await transaction(id, '2026-01-10', '5.00');
        const first = await open(id, '2026-01-31', '1000.00');
        await finish(id, first).expect(200);
        const second = await open(id, '2026-02-28', '1000.00');
        await archive(id);

        const writes = [
          await start(id, { statement_date: '2026-03-31', statement_balance: '1.00' }),
          await edit(id, second, { statement_balance: '1.00' }),
          await ticks(id, second, { tick: [row] }),
          await finish(id, second),
          await cancel(id, second),
          await undo(id, first),
        ];
        const finishedEdit = await edit(id, first, { statement_balance: '1.00' });

        for (const response of [...writes, finishedEdit]) {
          expect(response.status).toBe(409);
          expect(response.body.error.code).toBe('ACCOUNT_ARCHIVED');
        }
        await show(id, second).expect(200);
        await list(id).expect(200);
        await unarchive(id);
        await finish(id, second).expect(200);
      });
    });

    describe('access', () => {
      it('answers the uniform 404 to a non-member, a foreign account and a global admin', async () => {
        const { account, open, start, list } = api();
        const { id } = await account();
        const statement = await open(id, '2026-01-31', '1000.00');
        const body = { statement_date: '2026-02-28', statement_balance: '1.00' };

        for (const [user, admin] of [[BOB, false], [ADMIN, true]] as const) {
          const responses = [
            await send(app, 'get', `${api().base}/accounts/${id}/reconciliations.json`, user, undefined, admin),
            await send(app, 'get', `${api().base}/accounts/${id}/reconciliations/${statement}.json`, user, undefined, admin),
            await send(app, 'post', `${api().base}/accounts/${id}/reconciliations.json`, user, body, admin),
            await send(app, 'post', `${api().base}/accounts/${id}/reconciliations/${statement}/finish.json`, user, {}, admin),
          ];

          for (const response of responses) {
            expect(response.status).toBe(404);
            expect(response.headers['x-cache-invalidate']).toBeUndefined();
          }
        }
        await start(999_999, body).expect(404);
        await list('abc').expect(404);
      });

      it('lets the personal context act as owner (cancel and undo succeed)', async () => {
        if (orgId !== null) return;
        const { account, open, finish, undo, cancel } = api();
        const { id } = await account();
        const statement = await open(id, '2026-01-31', '1000.00');
        await finish(id, statement).expect(200);

        await undo(id, statement).expect(200);
        await cancel(id, statement).expect(204);
      });
    });
  });

  describe('roles (organization base path)', () => {
    const api = () => reconciliationClient(app, ALICE_ORG);

    it('gives a user 403 on cancel and undo, even with an invalid body, and for any statement id', async () => {
      const { account, open, cancel, undo } = api();
      const { id } = await account();
      const statement = await open(id, '2026-01-31', '1000.00');
      const user = ORG_MEMBERS[OrgRole.USER];

      for (const response of [
        await cancel(id, statement, user),
        await cancel(id, 999_999, user),
        await undo(id, statement, { color: 'red' }, user),
        await undo(id, 999_999, {}, user),
      ]) {
        expect(response.status).toBe(403);
        expect(withoutTimestamp(response)).toEqual(UNIFORM_403);
      }
      expect(repos.reconciliations.rows.some((row) => row.id === statement)).toBe(true);
    });

    it.each([OrgRole.ADMIN, OrgRole.OWNER])('lets an %s cancel and undo', async (role) => {
      const { account, open, finish, undo, cancel } = api();
      const { id } = await account();
      const statement = await open(id, '2026-01-31', '1000.00');
      await finish(id, statement).expect(200);

      await undo(id, statement, {}, ORG_MEMBERS[role]).expect(200);
      await cancel(id, statement, ORG_MEMBERS[role]).expect(204);
    });

    it('lets a user start, edit, tick and finish', async () => {
      const { account, start, edit, ticks, finish, transaction } = api();
      const { id } = await account();
      const user = ORG_MEMBERS[OrgRole.USER];
      const tx = await transaction(id, '2026-01-10', '5.00');

      const statement = (await start(id, { statement_date: '2026-02-28', statement_balance: '1005.00' }, user).expect(201)).body.id;
      await edit(id, statement, { statement_balance: '1005.00' }, user).expect(200);
      await ticks(id, statement, { tick: [tx] }, user).expect(200);
      await finish(id, statement, {}, user).expect(200);
    });
  });
});
