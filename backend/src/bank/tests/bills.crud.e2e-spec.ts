import type { INestApplication } from '@nestjs/common';
import { ACCOUNT_NOT_FOUND, billPath, CONTEXTS, createBill, post, provider, regular, setup, uniqueName, type Body } from './support/bills.fixtures.js';
import { addPayment } from './support/bills.repo-queries.js';
import { ALICE, ALICE_ORG, base, BOB, buildBankTestApp, createAccount, send, withoutTimestamp } from './support/build-bank-test-app.js';
import type { InMemoryBankRepos } from './support/in-memory-bank-repos.js';
import { ownerKeysIn } from './support/owner-matrix.js';

jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../account-balances.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../provider-bills-summary.query.js', () => jest.requireActual('./support/in-memory-provider-bills-summary.query.js'));

// One-off bill CRUD (bills.md, *One-off bills* and *Validation*, and the decisions of #56): create and show, list, update, delete.

const CURRENCY_MISMATCH = { error: { code: 'CURRENCY_MISMATCH', message: 'currency mismatch' }, statusCode: 422 };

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

    describe('update', () => {
      it('edits fields, clears the paying account and notes', async () => {
        const { bill } = await createBill(app, orgId);

        const response = await send(app, 'patch', billPath(orgId, bill.id), ALICE, {
          due_date: '2026-04-01',
          amount: '99.99',
          description: 'Renamed',
          notes: null,
          paying_account_id: null,
        }).expect(200);

        expect(response.body).toMatchObject({ due_date: '2026-04-01', amount: '99.99', description: 'Renamed', notes: null, paying_account: null });
      });

      it('answers 422 currency mismatch when the target provider has another currency, never rescaling', async () => {
        const { bill, paying } = await createBill(app, orgId);
        const usdProvider = await provider(app, orgId, { currency: 'USD' });
        const usdPaying = await regular(app, orgId, { currency: 'USD' });

        const response = await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: usdProvider.id }).expect(422);
        const withPaying = await send(app, 'patch', billPath(orgId, bill.id), ALICE, {
          provider_account_id: usdProvider.id,
          paying_account_id: usdPaying.id,
        }).expect(422);

        expect(withoutTimestamp(response)).toEqual(CURRENCY_MISMATCH);
        expect(withoutTimestamp(withPaying)).toEqual(CURRENCY_MISMATCH);
        const shown = await send(app, 'get', billPath(orgId, bill.id), ALICE).expect(200);
        expect(shown.body).toMatchObject({ currency: 'BRL', amount: '150.50', paying_account: { id: paying.id } });
      });

      it('moves a bill to another provider of the same currency and re-checks the paying account', async () => {
        const { bill } = await createBill(app, orgId);
        const other = await provider(app, orgId);

        const moved = await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: other.id }).expect(200);

        expect(moved.body).toMatchObject({ provider_account: { id: other.id }, currency: 'BRL', amount: '150.50' });
      });

      it('answers 409 ACCOUNT_ARCHIVED when the target provider is archived', async () => {
        const { bill } = await createBill(app, orgId);
        const archived = await provider(app, orgId);
        await send(app, 'post', `${base(orgId)}/accounts/${archived.id}/archive.json`, ALICE).expect(200);

        const response = await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: archived.id }).expect(409);

        expect(response.body.error.code).toBe('ACCOUNT_ARCHIVED');
      });

      it('lists and serves only one-offs, answers 404 for a recurring id and 400 for a recurring field', async () => {
        const { fee, bill } = await createBill(app, orgId);
        const recurring = (await send(app, 'post', `${base(orgId)}/accounts/${fee.id}/provider-bills.json`, ALICE, {
          kind: 'recurring', description: 'Rent', due_day: 5,
        }).expect(201)).body;

        const listed = await send(app, 'get', `${base(orgId)}/bills.json?provider_account_id=${fee.id}`, ALICE).expect(200);

        expect(listed.body.bills.map((row: Body) => row.id)).toEqual([bill.id]);
        expect(listed.body.bills[0].kind).toBe('one_off');
        await send(app, 'get', billPath(orgId, recurring.id), ALICE).expect(404);
        await send(app, 'patch', billPath(orgId, recurring.id), ALICE, { description: 'x' }).expect(404);
        await send(app, 'delete', billPath(orgId, recurring.id), ALICE).expect(404);
        for (const field of [{ kind: 'recurring' }, { charge_frequency: 'monthly' }, { due_day: 3 }, { due_month: 3 }, { bills_from: '2026-01-01' }, { show_in_calendar: true }]) {
          const { body } = await setup(app, orgId);
          await post(app, orgId, { ...body, ...field }).expect(400);
        }
      });

      it('stores kind one_off, and shares one-offs with provider-bills in both directions', async () => {
        const { fee, bill } = await createBill(app, orgId);
        const viaProviderBills = (await send(app, 'post', `${base(orgId)}/accounts/${fee.id}/provider-bills.json`, ALICE, {
          kind: 'one_off', description: 'Fine', due_date: '2026-05-05', expected_amount: '7.00',
        }).expect(201)).body;

        const seenHere = await send(app, 'get', billPath(orgId, viaProviderBills.id), ALICE).expect(200);
        const seenThere = await send(app, 'get', `${base(orgId)}/provider-bills/${bill.id}.json`, ALICE).expect(200);

        expect(repos.bills.rows.find((row) => row.id === bill.id)?.kind).toBe('one_off');
        expect(seenHere.body).toMatchObject({ amount: '7.00', due_date: '2026-05-05' });
        expect(seenThere.body).toMatchObject({ kind: 'one_off', expected_amount: '150.50', due_date: '2026-03-10' });
      });

      it('answers 422 for a foreign provider or paying account, and 409 when a paid bill changes provider', async () => {
        const { fee, bill } = await createBill(app, orgId);
        const bobs = await provider(app, null, {}, BOB);
        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: bobs.id }).expect(422);
        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { paying_account_id: 999999 }).expect(422);

        await addPayment(repos, fee.id, bill.id, 'paid');
        const other = await provider(app, orgId);
        const response = await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: other.id }).expect(409);
        expect(response.body.error.code).toBe('BILL_PAID');
        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { description: 'Still editable' }).expect(200);
      });

      it('moves a skip along with the bill\'s provider and due date', async () => {
        const { fee, bill } = await createBill(app, orgId);
        await addPayment(repos, fee.id, bill.id, 'skipped');
        const other = await provider(app, orgId);

        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: other.id, due_date: '2026-07-01' }).expect(200);

        expect(repos.billPayments.rows.find((row) => row.billId === bill.id)).toMatchObject({ sourceAccountId: other.id, dueDate: '2026-07-01' });
      });

      it('answers 400 for invalid or unknown fields', async () => {
        const { bill } = await createBill(app, orgId);

        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { amount: '0' }).expect(400);
        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { description: null }).expect(400);
        await send(app, 'patch', billPath(orgId, bill.id), ALICE, { organization_id: 3 }).expect(400);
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
