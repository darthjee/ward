import type { INestApplication } from '@nestjs/common';
import { type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import { calendarE2e, clearRepos } from '../../support/bank/calendar/calendar-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// `GET calendar.json` (bills.md, *Routes and permissions*, and the decisions of #56): occurrence
// shape, status, sorting, totals, the 366-day cap and archived / hidden sources.

describe('calendar (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { debt, provider, calendar, addBill, recurringOf, addPayment, addProviderPayment, archive } = calendarE2e(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => clearRepos(repos));

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('calendar.json', () => {
      it('answers derived occurrences in the occurrence shape, sorted by effective date', async () => {
        const paying = await createAccount(app, ALICE, orgId, { name: uniqueName('Checking') });
        const loan = await debt(orgId, { paying_account_id: paying.id });
        const fee = await provider(orgId);

        const response = await calendar(orgId).expect(200);

        expect(response.body.occurrences).toEqual([
          {
            kind: 'provider_bill',
            source_account: { id: fee.id, name: fee.name, type: 'provider_expense' },
            bill: null,
            source_bill: { id: (await recurringOf(fee.id)).id, description: expect.any(String) },
            nominal_date: '2026-01-05',
            effective_date: '2026-01-05',
            expected_amount: '200.00',
            currency: 'BRL',
            status: 'overdue',
            payment: null,
            default_paying_account: null,
          },
          {
            kind: 'debt',
            source_account: { id: loan.id, name: loan.name, type: 'debt' },
            bill: null,
            source_bill: null,
            nominal_date: '2026-01-10',
            effective_date: '2026-01-12',
            expected_amount: '500.00',
            currency: 'BRL',
            status: 'overdue',
            payment: null,
            default_paying_account: { id: paying.id, name: paying.name },
          },
        ]);
        expect(ownerKeysIn(response.body)).toEqual([]);
      });

      it('marks future occurrences open', async () => {
        await debt(orgId);

        const response = await calendar(orgId, 'from=2099-03-01&to=2099-03-31').expect(200);

        expect(response.body.occurrences.map((row: Body) => [row.nominal_date, row.status])).toEqual([['2099-03-10', 'open']]);
      });

      it('merges one-off bills (no weekend shift) and breaks ties by kind, source id, then bill id', async () => {
        const fee = await provider(orgId, { due_day: null });
        const loan = await debt(orgId);
        const second = await addBill({ providerAccountId: fee.id, dueDate: '2026-01-12', description: 'Second' });
        const first = await addBill({ providerAccountId: fee.id, dueDate: '2026-01-12', description: 'First' });
        await addBill({ providerAccountId: fee.id, dueDate: '2026-01-10', description: 'Saturday' });

        const response = await calendar(orgId).expect(200);

        expect(response.body.occurrences.map((row: Body) => [row.kind, row.effective_date, (row.bill as Body | null)?.id ?? null]))
          .toEqual([
            ['bill', '2026-01-10', expect.any(Number)],
            ['bill', '2026-01-12', Math.min(first.id, second.id)],
            ['bill', '2026-01-12', Math.max(first.id, second.id)],
            ['debt', '2026-01-12', null],
          ]);
        expect(response.body.occurrences[1]).toMatchObject({
          source_account: { id: fee.id, type: 'provider_expense' },
          bill: { description: 'Second' },
          nominal_date: '2026-01-12',
          expected_amount: '50.00',
        });
        expect(loan.id).toBeGreaterThan(0);
      });

      it('shows paid and skipped occurrences with their payment, and hides off-schedule payments', async () => {
        const paying = await createAccount(app, ALICE, orgId, { name: uniqueName('Checking') });
        const loan = await debt(orgId);
        const fee = await provider(orgId);
        await addPayment({ sourceAccountId: loan.id, dueDate: '2026-01-10', payingAccountId: paying.id });
        await addProviderPayment(fee.id, { dueDate: '2026-01-05', status: 'skipped', paidOn: null, amount: null });
        await addPayment({ sourceAccountId: loan.id, dueDate: '2026-01-11' });

        const response = await calendar(orgId).expect(200);

        expect(response.body.occurrences).toHaveLength(2);
        expect(response.body.occurrences[0]).toMatchObject({
          status: 'skipped',
          payment: { status: 'skipped', paid_on: null, amount: null, paying_account: null },
        });
        expect(response.body.occurrences[1]).toMatchObject({
          status: 'paid',
          payment: { id: expect.any(Number), status: 'paid', paid_on: '2026-01-12', amount: '490.00', paying_account: { id: paying.id, name: paying.name } },
        });
      });

      it('computes per-currency totals (expected, paid, open), never summed across currencies', async () => {
        const loan = await debt(orgId);
        const fee = await provider(orgId);
        await provider(orgId, { expected_amount: null, due_day: 20 });
        await provider(orgId, { expected_amount: '10.00', due_day: 15 }, { currency: 'USD' });
        await addPayment({ sourceAccountId: loan.id, dueDate: '2026-01-10', amount: 49000n });
        await addProviderPayment(fee.id, { dueDate: '2026-01-05', status: 'skipped', paidOn: null, amount: null });

        const response = await calendar(orgId).expect(200);

        expect(response.body.totals).toEqual([
          { currency: 'BRL', expected: '700.00', paid: '490.00', open: '0.00' },
          { currency: 'USD', expected: '10.00', paid: '0.00', open: '10.00' },
        ]);
      });

      it('answers an empty envelope for an empty range', async () => {
        await debt(orgId);

        const response = await calendar(orgId, 'from=2026-01-13&to=2026-02-09').expect(200);

        expect(response.body).toEqual({ occurrences: [], totals: [] });
      });

      it('hides archived sources, hidden schedules, and the one-off bills of archived providers', async () => {
        const archivedDebt = await debt(orgId);
        await debt(orgId, { show_in_calendar: false });
        const archivedProvider = await provider(orgId, { due_day: null });
        await addBill({ providerAccountId: archivedProvider.id, dueDate: '2026-01-15' });
        await archive(orgId, archivedDebt.id);
        await archive(orgId, archivedProvider.id);

        expect((await calendar(orgId).expect(200)).body.occurrences).toEqual([]);

        await send(app, 'post', `${base(orgId)}/accounts/${archivedProvider.id}/unarchive.json`, ALICE).expect(200);
        expect((await calendar(orgId).expect(200)).body.occurrences).toHaveLength(1);
      });

      it.each([
        ['a missing from', 'to=2026-01-31'],
        ['a missing to', 'from=2026-01-01'],
        ['an invalid date', 'from=2026-02-30&to=2026-03-31'],
        ['a malformed date', 'from=01/01/2026&to=2026-03-31'],
        ['a repeated parameter', 'from=2026-01-01&from=2026-01-02&to=2026-03-31'],
        ['from after to', 'from=2026-02-01&to=2026-01-31'],
        ['a range over 366 days', 'from=2026-01-01&to=2027-01-03'],
      ])('answers 400 for %s', async (_label, query) => {
        const response = await calendar(orgId, query).expect(400);

        expect(response.body.error.code).toBe('VALIDATION_FAILED');
      });

      it('accepts a 366-day range and a single day', async () => {
        await calendar(orgId, 'from=2026-01-01&to=2027-01-02').expect(200);
        await calendar(orgId, 'from=2026-01-12&to=2026-01-12').expect(200);
      });

      it('sends X-Cache-Allow and the user-scoped Cache-Control', async () => {
        const response = await calendar(orgId).expect(200);

        expect(response.headers['x-cache-allow']).toBe('true');
        expect(response.headers['x-skip-cache']).toBeUndefined();
        expect(response.headers['cache-control']).toBe('private, no-store');
      });
    });
  });
});
