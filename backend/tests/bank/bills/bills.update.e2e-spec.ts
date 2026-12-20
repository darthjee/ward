import type { INestApplication } from '@nestjs/common';
import { type Body, CONTEXTS, CURRENCY_MISMATCH } from '../../support/bank/bank-e2e.js';
import { billPath, createBill, post, provider, regular, setup } from '../../support/bank/bills/bills.fixtures.js';
import { addPayment } from '../../support/bank/bills/bills.repo-queries.js';
import { ALICE, base, BOB, buildBankTestApp, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// One-off bill updates (bills.md, *One-off bills* and *Validation*, and the decisions of #56).

describe('one-off bills - update (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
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
  });
});
