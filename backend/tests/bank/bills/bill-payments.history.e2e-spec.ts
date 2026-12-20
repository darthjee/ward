import type { INestApplication } from '@nestjs/common';
import { type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import {
  addRecurring,
  archive,
  billPaymentPath,
  calendarRow,
  createBill,
  debt,
  history,
  occurrencePath,
  paid,
  pay,
  payBill,
  perBillPath,
  provider,
  regular,
  undoBill,
  unarchive,
} from '../../support/bank/bills/bill-payments.fixtures.js';
import { billOf, recurringOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
import {
  ADMIN,
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  createAccount,
  NOT_FOUND_BODY,
  send,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

describe('bill payments - history and owner contexts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('bill history', () => {
      it('keeps off-schedule payments after a schedule edit, listed but absent from the calendar, back when changed back', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId);
        await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);
        const patchDueDay = (dueDay: number) =>
          send(app, 'patch', `${base(orgId)}/accounts/${loan.id}.json`, ALICE, { debt: { due_day: dueDay } }).expect(200);

        await patchDueDay(15);
        const moved = await history(app, orgId, loan.id).expect(200);
        expect(moved.body.payments).toEqual([{
          id: expect.any(Number),
          status: 'paid',
          paid_on: '2026-01-12',
          amount: '490.00',
          paying_account: { id: checking.id, name: checking.name },
          due_date: '2026-01-10',
          bill: null,
          source_bill: null,
          off_schedule: true,
        }]);
        expect(await calendarRow(app, orgId, loan.id)).toMatchObject({ nominal_date: '2026-01-15', payment: null });

        await patchDueDay(10);
        expect((await history(app, orgId, loan.id).expect(200)).body.payments[0].off_schedule).toBe(false);
        expect(await calendarRow(app, orgId, loan.id)).toMatchObject({ nominal_date: '2026-01-10', status: 'paid' });
      });

      it('lists a provider\'s recurring bill rows per bill, newest due date first, with no owner fields', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const recurring = billOf(repos, fee.id);
        await payBill(app, orgId, recurring, '2026-01-05', { status: 'skipped' }).expect(201);
        await payBill(app, orgId, recurring, '2026-02-05', paid(checking.id)).expect(201);

        const response = await send(app, 'get', `${base(orgId)}/provider-bills/${recurring}/bill-payments.json`, ALICE).expect(200);

        expect(response.body.payments.map((row: Body) => [row.due_date, row.status, row.bill, row.off_schedule])).toEqual([
          ['2026-02-05', 'paid', null, false],
          ['2026-01-05', 'skipped', null, false],
        ]);
        expect(response.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 2 });
        expect(response.headers['x-cache-allow']).toBe('true');
        expect(response.headers['x-skip-cache']).toBeUndefined();
        expect(response.headers['cache-control']).toBe('private, no-store');
        expect(ownerKeysIn(response.body)).toEqual([]);
        expect((await history(app, orgId, fee.id).expect(404)).body).toEqual(NOT_FOUND_BODY);
      });

      it('lists one provider bill\'s history per bill, flags only that bill\'s drift, and survives an archived provider', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);
        const [first] = recurringOf(repos, fee.id);
        const second = await addRecurring(app, orgId, fee.id, { due_day: 15 });
        const path = (id: number | string, query = '') => `${base(orgId)}/provider-bills/${id}/bill-payments.json${query}`;
        await payBill(app, orgId, first.id, '2026-01-05', paid(checking.id)).expect(201);
        await payBill(app, orgId, second.id, '2026-01-15', { status: 'skipped' }).expect(201);
        await send(app, 'patch', `${base(orgId)}/provider-bills/${first.id}.json`, ALICE, { due_day: 6 }).expect(200);

        const firstRows = (await send(app, 'get', path(first.id), ALICE).expect(200)).body;
        const secondRows = (await send(app, 'get', path(second.id), ALICE).expect(200)).body;

        expect(firstRows.payments).toHaveLength(1);
        expect(firstRows.payments[0]).toMatchObject({ due_date: '2026-01-05', off_schedule: true, bill: null, source_bill: { id: first.id } });
        expect(secondRows.payments).toHaveLength(1);
        expect(secondRows.payments[0]).toMatchObject({ off_schedule: false, source_bill: { id: second.id } });
        expect(ownerKeysIn(firstRows)).toEqual([]);
        expect(JSON.stringify(firstRows)).not.toContain('notes');

        await archive(app, orgId, fee.id);
        expect((await send(app, 'get', path(first.id), ALICE).expect(200)).body.payments).toHaveLength(1);
        await unarchive(app, orgId, fee.id);
        await undoBill(app, orgId, first.id, '2026-01-05').expect(204);
        await undoBill(app, orgId, second.id, '2026-01-15').expect(204);
        await repos.accounts.delete({ id: fee.id });
      });

      it('lists a one-off bill\'s history, and answers the uniform 404 for foreign, debt and bad ids and 400 for a bad page', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId, { due_day: null });
        const bill = await createBill(app, orgId, fee.id, checking.id);
        const loan = await debt(app, orgId);
        const path = (id: number | string, query = '') => `${base(orgId)}/provider-bills/${id}/bill-payments.json${query}`;
        await payBill(app, orgId, bill.id, '2026-01-20', { status: 'skipped' }).expect(201);

        const rows = (await send(app, 'get', path(bill.id), ALICE).expect(200)).body.payments;
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ bill: { id: bill.id }, source_bill: { id: bill.id }, off_schedule: false });
        for (const id of [loan.id, 999999, 'abc']) {
          expect((await send(app, 'get', path(id), ALICE).expect(404)).body).toEqual(NOT_FOUND_BODY);
        }
        expect((await send(app, 'get', path(bill.id), BOB).expect(404)).body).toEqual(NOT_FOUND_BODY);
        await send(app, 'get', path(bill.id, '?page=0'), ALICE).expect(400);
        await undoBill(app, orgId, bill.id, '2026-01-20').expect(204);
        await repos.accounts.delete({ id: fee.id });
        await repos.accounts.delete({ id: loan.id });
      });

      it('paginates 50 per page and answers 400 for an invalid page', async () => {
        const loan = await debt(app, orgId);
        for (let index = 0; index < 51; index++) {
          const year = 2026 + Math.floor(index / 12);
          const month = String((index % 12) + 1).padStart(2, '0');
          await pay(app, orgId, loan.id, `${year}-${month}-10`, { status: 'skipped' }).expect(201);
        }

        const second = await history(app, orgId, loan.id, '?page=2').expect(200);

        expect(second.body.payments).toHaveLength(1);
        expect(second.body.pagination).toEqual({ page: 2, per_page: 50, total_pages: 2, total_count: 51 });
        expect((await history(app, orgId, loan.id, '?page=3').expect(200)).body.payments).toEqual([]);
        await history(app, orgId, loan.id, '?page=0').expect(400);
        await history(app, orgId, loan.id, '?page=x').expect(400);
      });

      it('keeps the history of an archived account readable, like its ledger', async () => {
        const loan = await debt(app, orgId);
        await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(201);
        await archive(app, orgId, loan.id);

        expect((await history(app, orgId, loan.id).expect(200)).body.payments).toHaveLength(1);
      });

      it('answers the uniform 404 for a regular or investment account', async () => {
        const checking = await regular(app, orgId);
        const investment = await createAccount(app, ALICE, orgId, { type: 'investment', name: uniqueName('CDB'), opening_balance: '0' });

        expect((await history(app, orgId, checking.id).expect(404)).body).toEqual(NOT_FOUND_BODY);
        expect((await history(app, orgId, investment.id).expect(404)).body).toEqual(NOT_FOUND_BODY);
      });
    });
  });

  describe('owner contexts', () => {
    type Owned = { debt: number; bill: number };
    const owned: Record<string, Owned> = {};

    beforeAll(async () => {
      for (const [key, user, orgId] of [
        ['alicePersonal', ALICE, null],
        ['aliceOrg', ALICE, ALICE_ORG],
        ['bobPersonal', BOB, null],
        ['bobOrg', BOB, BOB_ORG],
      ] as const) {
        const checking = await regular(app, orgId, {}, user);
        const fee = await provider(app, orgId, { due_day: null }, {}, user);
        const bill = (await send(app, 'post', `${base(orgId)}/bills.json`, user, {
          provider_account_id: fee.id,
          paying_account_id: checking.id,
          due_date: '2026-01-20',
          amount: '1.00',
          description: 'x',
        }).expect(201)).body.id;
        owned[key] = { debt: (await debt(app, orgId, {}, {}, user)).id, bill };
      }
    });

    const CASES: Array<[string, string, boolean, number | null, string]> = [
      ['an unknown id', ALICE, false, null, 'unknown'],
      ['another user\'s personal record', ALICE, false, null, 'bobPersonal'],
      ['an organization record on a personal route', ALICE, false, null, 'aliceOrg'],
      ['a personal record on an organization route', ALICE, false, ALICE_ORG, 'alicePersonal'],
      ['another organization\'s record', ALICE, false, ALICE_ORG, 'bobOrg'],
      ['a non-member :orgId', ALICE, false, BOB_ORG, 'bobOrg'],
      ['a global admin on another user\'s personal record', ADMIN, true, null, 'alicePersonal'],
      ['a global admin who is not a member', ADMIN, true, ALICE_ORG, 'aliceOrg'],
    ];

    it.each(CASES)('answers the uniform 404 on all eight routes for %s', async (_label, user, admin, orgId, key) => {
      const ids = owned[key] ?? { debt: 999999, bill: 999999 };
      const responses = [
        await send(app, 'post', occurrencePath(orgId, ids.debt, '2026-01-10'), user, { status: 'skipped' }, admin),
        await send(app, 'delete', occurrencePath(orgId, ids.debt, '2026-01-10'), user, undefined, admin),
        await send(app, 'post', billPaymentPath(orgId, ids.bill), user, { status: 'skipped' }, admin),
        await send(app, 'delete', billPaymentPath(orgId, ids.bill), user, undefined, admin),
        await send(app, 'get', `${base(orgId)}/accounts/${ids.debt}/bill-payments.json`, user, undefined, admin),
        await send(app, 'post', perBillPath(orgId, ids.bill, '2026-01-20'), user, { status: 'skipped' }, admin),
        await send(app, 'delete', perBillPath(orgId, ids.bill, '2026-01-20'), user, undefined, admin),
        await send(app, 'get', `${base(orgId)}/provider-bills/${ids.bill}/bill-payments.json`, user, undefined, admin),
      ];

      for (const response of responses) {
        expect(response.status).toBe(404);
        expect(response.body).toEqual(NOT_FOUND_BODY);
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
      }
      const ownedDebts = Object.values(owned).map(({ debt: id }) => id);
      expect(repos.billPayments.rows.some((row) => ownedDebts.includes(row.sourceAccountId))).toBe(false);
    });

    it('invalidates only the acting organization\'s bank prefix', async () => {
      const response = await send(app, 'post', occurrencePath(ALICE_ORG, owned.aliceOrg.debt, '2026-01-10'), ALICE, { status: 'skipped' })
        .expect(201);
      const header = response.headers['x-cache-invalidate'];

      expect(header).toBe(`/orgs/${ALICE_ORG}/bank`);
      expect(header).not.toContain(`/orgs/${BOB_ORG}`);
      expect(header.split(', ')).not.toContain('/bank');
    });

    it('answers the uniform 404 for a non-numeric id and a regular account', async () => {
      const checking = await regular(app, null);

      for (const path of [occurrencePath(null, 'abc', '2026-01-10'), occurrencePath(null, checking.id, '2026-01-10'), billPaymentPath(null, 'abc')]) {
        expect((await send(app, 'post', path, ALICE, { status: 'skipped' }).expect(404)).body).toEqual(NOT_FOUND_BODY);
      }
      expect((await send(app, 'get', '/bank/accounts/abc/bill-payments.json', ALICE).expect(404)).body).toEqual(NOT_FOUND_BODY);
    });
  });
});
