import type { INestApplication } from '@nestjs/common';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';
import { billPath, code, listPath, oneOff, providerBillsClient, recurring } from '../../support/bank/provider-bills/provider-bills-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// `provider-bills` CRUD (docs/agents/specs/split-provider/api/provider-bills.md): create, show,
// list and delete. Updates live in `provider-bills.update`, the uniform 404 in `provider-bills.not-found`.

describe('provider-bills (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { provider, regular, post, addPayment, archive } = providerBillsClient(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('create and show', () => {
      it('creates a recurring bill with the defaults and shows it', async () => {
        const fee = await provider(orgId);
        const created = await post(orgId, fee.id, recurring('  Rent  ')).expect(201);

        expect(created.body).toEqual({
          id: expect.any(Number),
          provider_account_id: fee.id,
          kind: 'recurring',
          description: 'Rent',
          paying_account_id: null,
          expected_amount: null,
          notes: null,
          charge_frequency: 'monthly',
          due_day: 5,
          due_month: null,
          bills_from: new Date().toISOString().slice(0, 10),
          show_in_calendar: true,
          due_date: null,
          created_at: expect.any(String),
          updated_at: expect.any(String),
        });
        expect(created.headers['x-skip-cache']).toBe('true');
        expect(created.headers['x-cache-invalidate']).toBe(base(orgId));
        const shown = await send(app, 'get', billPath(orgId, created.body.id), ALICE).expect(200);
        expect(shown.body).toEqual(created.body);
        expect(shown.headers['x-cache-allow']).toBe('true');
        expect(ownerKeysIn(shown.body)).toEqual([]);
      });

      it('creates a yearly recurring bill and a one-off, formatting the amount', async () => {
        const fee = await provider(orgId);
        const yearly = await post(orgId, fee.id, recurring('Tax', { charge_frequency: 'yearly', due_month: 3, expected_amount: '99.9' })).expect(201);
        const single = await post(orgId, fee.id, oneOff('Fine', { notes: 'n' })).expect(201);

        expect(yearly.body).toMatchObject({ charge_frequency: 'yearly', due_month: 3, expected_amount: '99.90' });
        expect(single.body).toMatchObject({
          kind: 'one_off', due_date: '2026-03-10', expected_amount: '10.00', notes: 'n', charge_frequency: null, due_day: null, bills_from: null, show_in_calendar: null,
        });
      });

      it.each([
        ['a recurring bill without due_day', { kind: 'recurring', description: 'a' }],
        ['a recurring bill with due_date', recurring('a', { due_date: '2026-03-10' })],
        ['a yearly bill without due_month', recurring('a', { charge_frequency: 'yearly' })],
        ['a one-off without due_date', { kind: 'one_off', description: 'a', expected_amount: '1' }],
        ['a one-off without expected_amount', { kind: 'one_off', description: 'a', due_date: '2026-03-10' }],
        ['a one-off with a zero amount', oneOff('a', { expected_amount: '0' })],
        ['a one-off with due_day', oneOff('a', { due_day: 3 })],
        ['a one-off with charge_frequency', oneOff('a', { charge_frequency: 'monthly' })],
        ['an unknown kind', { kind: 'weekly', description: 'a' }],
        ['an id', recurring('a', { id: 9 })],
        ['an owner', recurring('a', { user_id: 9 })],
        ['created_at', recurring('a', { created_at: '2020-01-01' })],
      ])('answers 400 for %s', async (_label, body) => {
        const fee = await provider(orgId);

        await post(orgId, fee.id, body).expect(400);
      });

      it('answers 409 ACCOUNT_ARCHIVED under an archived provider, but lists it', async () => {
        const fee = await provider(orgId);
        await post(orgId, fee.id, recurring('Rent')).expect(201);
        await archive(orgId, fee.id);

        const rejected = await post(orgId, fee.id, recurring('Other')).expect(409);
        const listed = await send(app, 'get', listPath(orgId, fee.id), ALICE).expect(200);

        expect(code(rejected)).toBe('ACCOUNT_ARCHIVED');
        expect(listed.body.provider_bills).toHaveLength(1);
      });

      it('answers 422 for an unknown or other-currency paying account', async () => {
        const fee = await provider(orgId);
        const usd = await regular(orgId, { currency: 'USD' });

        expect(code(await post(orgId, fee.id, recurring('a', { paying_account_id: 999999 })).expect(422))).toBe('ACCOUNT_NOT_FOUND');
        expect(code(await post(orgId, fee.id, recurring('a', { paying_account_id: usd.id })).expect(422))).toBe('CURRENCY_MISMATCH');
      });

      it('accepts a paying account of the provider currency', async () => {
        const fee = await provider(orgId);
        const paying = await regular(orgId);
        const created = await post(orgId, fee.id, recurring('a', { paying_account_id: paying.id })).expect(201);

        expect(created.body.paying_account_id).toBe(paying.id);
      });
    });

    describe('list', () => {
      it('lists recurring bills by description, then one-offs by newest due date', async () => {
        const fee = await provider(orgId);
        const bills = [
          (await post(orgId, fee.id, oneOff('old', { due_date: '2026-01-01' })).expect(201)).body,
          (await post(orgId, fee.id, recurring('b')).expect(201)).body,
          (await post(orgId, fee.id, oneOff('new', { due_date: '2026-06-01' })).expect(201)).body,
          (await post(orgId, fee.id, recurring('a')).expect(201)).body,
        ];

        const all = await send(app, 'get', listPath(orgId, fee.id), ALICE).expect(200);
        const onlyRecurring = await send(app, 'get', listPath(orgId, fee.id, '?kind=recurring'), ALICE).expect(200);
        const onlyOneOff = await send(app, 'get', listPath(orgId, fee.id, '?kind=one_off'), ALICE).expect(200);
        const unknown = await send(app, 'get', listPath(orgId, fee.id, '?kind=nope'), ALICE).expect(200);

        expect(all.body.provider_bills.map((bill: Body) => bill.id)).toEqual([bills[3].id, bills[1].id, bills[2].id, bills[0].id]);
        expect(all.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 1, total_count: 4 });
        expect(all.headers['x-cache-allow']).toBe('true');
        expect(onlyRecurring.body.provider_bills).toHaveLength(2);
        expect(onlyOneOff.body.provider_bills).toHaveLength(2);
        expect(unknown.body.provider_bills).toEqual([]);
        expect(unknown.body.pagination.total_count).toBe(0);
      });

      it('paginates across both kinds, 50 per page', async () => {
        const fee = await provider(orgId);
        for (let i = 0; i < 3; i += 1) {
          await post(orgId, fee.id, recurring(`r${i}`)).expect(201);
        }
        for (let i = 0; i < 49; i += 1) {
          await post(orgId, fee.id, oneOff(`o${i}`, { due_date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}` })).expect(201);
        }

        const first = await send(app, 'get', listPath(orgId, fee.id), ALICE).expect(200);
        const second = await send(app, 'get', listPath(orgId, fee.id, '?page=2'), ALICE).expect(200);
        const third = await send(app, 'get', listPath(orgId, fee.id, '?page=3'), ALICE).expect(200);

        expect(first.body.provider_bills).toHaveLength(50);
        expect(first.body.provider_bills.slice(0, 3).map((bill: Body) => bill.description)).toEqual(['r0', 'r1', 'r2']);
        expect(second.body.provider_bills).toHaveLength(2);
        expect(second.body.provider_bills.every((bill: Body) => bill.kind === 'one_off')).toBe(true);
        expect(third.body.provider_bills).toEqual([]);
        expect(first.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 2, total_count: 52 });
        await send(app, 'get', listPath(orgId, fee.id, '?page=0'), ALICE).expect(400);
        await send(app, 'get', listPath(orgId, fee.id, '?page=x'), ALICE).expect(400);
      });
    });

    describe('delete', () => {
      it('deletes a bill, cascading skipped payments, and answers 204', async () => {
        const fee = await provider(orgId);
        const rec = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;
        await addPayment(fee.id, { providerBillId: rec.id }, 'skipped');
        await addPayment(fee.id, { billId: single.id }, 'skipped');

        const deleted = await send(app, 'delete', billPath(orgId, rec.id), ALICE).expect(204);
        await send(app, 'delete', billPath(orgId, single.id), ALICE).expect(204);

        expect(deleted.headers['x-skip-cache']).toBe('true');
        expect(deleted.headers['x-cache-invalidate']).toBe(base(orgId));
        expect(repos.billPayments.rows.filter((row) => row.sourceAccountId === fee.id)).toEqual([]);
        await send(app, 'get', billPath(orgId, rec.id), ALICE).expect(404);
      });

      it('answers 409 PROVIDER_BILL_PAID for a bill with a paid payment, of either kind', async () => {
        const fee = await provider(orgId);
        const rec = (await post(orgId, fee.id, recurring('Rent')).expect(201)).body;
        const single = (await post(orgId, fee.id, oneOff('Fine')).expect(201)).body;
        await addPayment(fee.id, { providerBillId: rec.id }, 'skipped', '2026-02-05');
        await addPayment(fee.id, { providerBillId: rec.id }, 'paid', '2026-03-05');
        await addPayment(fee.id, { billId: single.id }, 'paid');

        expect(code(await send(app, 'delete', billPath(orgId, rec.id), ALICE).expect(409))).toBe('PROVIDER_BILL_PAID');
        expect(code(await send(app, 'delete', billPath(orgId, single.id), ALICE).expect(409))).toBe('PROVIDER_BILL_PAID');
        await send(app, 'get', billPath(orgId, rec.id), ALICE).expect(200);
      });
    });
  });
});
