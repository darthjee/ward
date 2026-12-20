import type { INestApplication } from '@nestjs/common';
import { ACCOUNT_NOT_FOUND, type Body, CONTEXTS, CURRENCY_MISMATCH, uniqueName } from '../../support/bank/bank-e2e.js';
import { billPath, createBill, post, provider, regular, setup } from '../../support/bank/bills/bills.fixtures.js';
import { addPayment } from '../../support/bank/bills/bills.repo-queries.js';
import { ALICE, ALICE_ORG, base, BOB, buildBankTestApp, createAccount, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// One-off bill CRUD (bills.md, *One-off bills* and *Validation*, and the decisions of #56): create and show, list, delete.
// Updates live in `bills.update`.

describe('one-off bills - crud (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('create and show', () => {
      it('creates a bill and answers the bill response, with no owner fields', async () => {
        const { fee, paying, bill } = await createBill(app, orgId);

        expect(bill).toEqual({
          id: expect.any(Number),
          kind: 'one_off',
          provider_account: { id: fee.id, name: fee.name },
          paying_account: { id: paying.id, name: paying.name },
          due_date: '2026-03-10',
          amount: '150.50',
          currency: 'BRL',
          description: 'Car tax',
          notes: 'yearly',
          payment: null,
          created_at: expect.any(String),
          updated_at: expect.any(String),
        });
        const shown = await send(app, 'get', billPath(orgId, bill.id), ALICE).expect(200);
        expect(shown.body).toEqual(bill);
        expect(ownerKeysIn([bill, shown.body])).toEqual([]);
        expect(shown.headers['x-cache-allow']).toBe('true');
        expect(shown.headers['x-skip-cache']).toBeUndefined();
      });

      it('accepts a past due date and amounts in the provider currency', async () => {
        const fee = await provider(app, orgId, { currency: 'JPY' });
        const paying = await regular(app, orgId, { currency: 'JPY' });

        const created = await post(app, orgId, {
          provider_account_id: fee.id,
          paying_account_id: paying.id,
          due_date: '2001-01-01',
          amount: '5000',
          description: 'Old fine',
        }).expect(201);

        expect(created.body).toMatchObject({ amount: '5000', currency: 'JPY', due_date: '2001-01-01', notes: null });
        await post(app, orgId, { provider_account_id: fee.id, paying_account_id: paying.id, due_date: '2001-01-01', amount: '1.5', description: 'x' })
          .expect(400);
      });

      it.each([
        ['a missing provider_account_id', { provider_account_id: undefined }],
        ['a missing paying_account_id', { paying_account_id: undefined }],
        ['an invalid due_date', { due_date: '2026-02-30' }],
        ['a zero amount', { amount: '0' }],
        ['a negative amount', { amount: '-1.00' }],
        ['too many decimals', { amount: '1.001' }],
        ['an amount over the bound', { amount: '100000000000.01' }],
        ['a blank description', { description: '   ' }],
        ['a description over 255 code points', { description: '😀'.repeat(256) }],
        ['notes over 2000 characters', { notes: 'a'.repeat(2001) }],
        ['an unknown field', { user_id: 1 }],
        ['a status field', { status: 'paid' }],
      ])('answers 400 for %s (never truncated)', async (_label, fields) => {
        const { body } = await setup(app, orgId);

        await post(app, orgId, { ...body, ...fields }).expect(400);
      });

      it('accepts a 255-code-point description and the amount bound itself', async () => {
        await createBill(app, orgId, { description: '😀'.repeat(255), amount: '100000000000.00' });
      });

      it('answers one generic 422 for every invalid provider_account_id or paying_account_id', async () => {
        const { fee, paying, body } = await setup(app, orgId);
        const otherContext = await provider(app, orgId === null ? ALICE_ORG : null);
        const otherContextPaying = await regular(app, orgId === null ? ALICE_ORG : null);
        const bobs = await provider(app, null, {}, BOB);
        const bobsPaying = await regular(app, null, {}, BOB);
        const archivedProvider = await provider(app, orgId);
        const archivedPaying = await regular(app, orgId);
        const debt = await createAccount(app, ALICE, orgId, { type: 'debt', name: uniqueName('Loan') });
        await send(app, 'post', `${base(orgId)}/accounts/${archivedProvider.id}/archive.json`, ALICE).expect(200);
        await send(app, 'post', `${base(orgId)}/accounts/${archivedPaying.id}/archive.json`, ALICE).expect(200);

        const bodies = [];
        for (const providerId of [999999, otherContext.id, bobs.id, paying.id, debt.id, archivedProvider.id]) {
          bodies.push(withoutTimestamp(await post(app, orgId, { ...body, provider_account_id: providerId }).expect(422)));
        }
        for (const payingId of [999999, otherContextPaying.id, bobsPaying.id, fee.id, debt.id, archivedPaying.id]) {
          bodies.push(withoutTimestamp(await post(app, orgId, { ...body, paying_account_id: payingId }).expect(422)));
        }

        bodies.forEach((response) => expect(response).toEqual(ACCOUNT_NOT_FOUND));
      });

      it('answers 422 currency mismatch for a paying account of another currency', async () => {
        const { body } = await setup(app, orgId);
        const usd = await regular(app, orgId, { currency: 'USD' });

        expect(withoutTimestamp(await post(app, orgId, { ...body, paying_account_id: usd.id }).expect(422))).toEqual(CURRENCY_MISMATCH);
      });

      it('invalidates the owner\'s bank prefix on create, and nothing on a rejected create', async () => {
        const { body } = await setup(app, orgId);

        const created = await post(app, orgId, body).expect(201);
        const rejected = await post(app, orgId, { ...body, provider_account_id: 999999 }).expect(422);

        expect(created.headers['x-cache-invalidate']).toBe(base(orgId));
        expect(rejected.headers['x-cache-invalidate']).toBeUndefined();
      });
    });

    describe('list', () => {
      it('lists the owner\'s bills newest due date first, then newest id, with pagination', async () => {
        const { fee, paying } = await setup(app, orgId);
        const base_ = { provider_account_id: fee.id, paying_account_id: paying.id, amount: '1', description: 'x' };
        const older = (await post(app, orgId, { ...base_, due_date: '2026-01-01' }).expect(201)).body;
        const first = (await post(app, orgId, { ...base_, due_date: '2026-05-01' }).expect(201)).body;
        const second = (await post(app, orgId, { ...base_, due_date: '2026-05-01' }).expect(201)).body;

        const response = await send(app, 'get', `${base(orgId)}/bills.json?provider_account_id=${fee.id}`, ALICE).expect(200);

        expect(response.body.bills.map((row: Body) => row.id)).toEqual([second.id, first.id, older.id]);
        expect(response.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 3 });
        expect(response.headers['x-cache-allow']).toBe('true');
        expect(response.headers['x-skip-cache']).toBeUndefined();
        expect(ownerKeysIn(response.body)).toEqual([]);
      });

      it('paginates 50 per page and answers 400 for an invalid page', async () => {
        const { fee, paying } = await setup(app, orgId);
        for (let i = 0; i < 51; i++) {
          await post(app, orgId, { provider_account_id: fee.id, paying_account_id: paying.id, due_date: '2026-01-01', amount: '1', description: `${i}` })
            .expect(201);
        }
        const path = `${base(orgId)}/bills.json?provider_account_id=${fee.id}`;

        const second = await send(app, 'get', `${path}&page=2`, ALICE).expect(200);

        expect(second.body.bills).toHaveLength(1);
        expect(second.body.pagination).toEqual({ page: 2, per_page: 50, total_pages: 2, total_count: 51 });
        await send(app, 'get', `${path}&page=0`, ALICE).expect(400);
        await send(app, 'get', `${path}&page=abc`, ALICE).expect(400);
      });

      it('answers an empty list (never 404) for an unknown, foreign or non-provider filter', async () => {
        const bobs = await provider(app, null, {}, BOB);
        const paying = await regular(app, orgId);

        for (const id of [999999, bobs.id, paying.id]) {
          const response = await send(app, 'get', `${base(orgId)}/bills.json?provider_account_id=${id}`, ALICE).expect(200);
          expect(response.body).toEqual({ bills: [], pagination: { page: 1, per_page: 50, total_pages: 1, total_count: 0 } });
        }
        await send(app, 'get', `${base(orgId)}/bills.json?provider_account_id=abc`, ALICE).expect(400);
      });
    });

    describe('delete', () => {
      it('hard-deletes an unpaid bill (204)', async () => {
        const { bill } = await createBill(app, orgId);

        const response = await send(app, 'delete', billPath(orgId, bill.id), ALICE).expect(204);

        expect(response.headers['cache-control']).toBe('no-store');
        await send(app, 'get', billPath(orgId, bill.id), ALICE).expect(404);
      });

      it('deletes a skipped bill together with its payment row', async () => {
        const { fee, bill } = await createBill(app, orgId);
        await addPayment(repos, fee.id, bill.id, 'skipped');

        await send(app, 'delete', billPath(orgId, bill.id), ALICE).expect(204);

        expect(repos.billPayments.rows.some((row) => row.billId === bill.id)).toBe(false);
      });

      it('answers 409 for a paid bill and keeps it', async () => {
        const { fee, bill } = await createBill(app, orgId);
        await addPayment(repos, fee.id, bill.id, 'paid');

        const response = await send(app, 'delete', billPath(orgId, bill.id), ALICE).expect(409);

        expect(response.body.error.code).toBe('BILL_PAID');
        const shown = await send(app, 'get', billPath(orgId, bill.id), ALICE).expect(200);
        expect(shown.body.payment).toMatchObject({ status: 'paid', amount: '150.50' });
      });
    });
  });
});
