import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../../../src/bank/ledger-date.js';
import { addDays } from '../../../src/bank/occurrence-generator.js';
import type { OccurrenceResponse } from '../../../src/bank/occurrence-response.js';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { calendarE2e, clearRepos } from '../../support/bank/calendar/calendar-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// `GET calendar/overdue.json` (bills.md, *Routes and permissions*, and the decisions of #56), and a
// provider with two recurring bills across both calendar routes.

describe('calendar (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { debt, provider, calendar, overdue, addBill, recurringOf, addPayment } = calendarE2e(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => clearRepos(repos));

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('provider with two recurring bills', () => {
      it('lists each bill as its own series, matches payments per bill and lists overdue per bill', async () => {
        const fee = await provider(orgId);
        const second = await send(app, 'post', `${base(orgId)}/accounts/${fee.id}/provider-bills.json`, ALICE, {
          kind: 'recurring', description: 'Second plan', due_day: 5, bills_from: '2026-01-01',
        }).expect(201);
        const first = await recurringOf(fee.id);
        await addPayment({ sourceAccountId: fee.id, providerBillId: first.id, dueDate: '2026-01-05' });

        const january = (await calendar(orgId).expect(200)).body.occurrences as Body[];
        const late = (await overdue(orgId).expect(200)).body.occurrences as Body[];

        expect(january.map((row) => [(row.source_bill as Body).id, row.status])).toEqual([[first.id, 'paid'], [second.body.id, 'overdue']]);
        expect(late.filter((row) => row.nominal_date === '2026-01-05').map((row) => (row.source_bill as Body).id)).toEqual([second.body.id]);
      });
    });

    describe('calendar/overdue.json', () => {
      it('lists only open past occurrences, oldest first, with { currency, open } totals', async () => {
        const today = todayUtc(new Date());
        const billsFrom = addDays(today, -70);
        const loan = await debt(orgId, { due_day: 1, bills_from: billsFrom });
        const fee = await provider(orgId, { due_day: null });
        await addBill({ providerAccountId: fee.id, dueDate: addDays(today, -1), expectedAmount: 1234n });
        await addBill({ providerAccountId: fee.id, dueDate: today });
        const paidBill = await addBill({ providerAccountId: fee.id, dueDate: addDays(today, -3) });
        await addPayment({ sourceAccountId: fee.id, billId: paidBill.id, dueDate: paidBill.dueDate as string });

        const response = await overdue(orgId).expect(200);
        const rows = response.body.occurrences as OccurrenceResponse[];

        expect(rows.length).toBeGreaterThanOrEqual(3);
        rows.forEach((row) => {
          expect(row.status).toBe('overdue');
          expect(row.effective_date < today).toBe(true);
          expect(row.nominal_date >= billsFrom).toBe(true);
        });
        expect(rows.map((row) => row.effective_date)).toEqual([...rows.map((row) => row.effective_date)].sort());
        expect(rows.filter((row) => row.kind === 'bill')).toEqual([expect.objectContaining({ expected_amount: '12.34' })]);
        expect(rows.filter((row) => row.kind === 'debt').every((row) => row.source_account.id === loan.id)).toBe(true);
        expect(response.body.totals).toEqual([
          { currency: 'BRL', open: ((rows.length - 1) * 500 + 12.34).toFixed(2) },
        ]);
      });

      it('drops a paid or skipped occurrence from the overdue list', async () => {
        const loan = await debt(orgId, { bills_from: '2026-01-01', due_day: 10 });
        await addPayment({ sourceAccountId: loan.id, dueDate: '2026-01-10' });
        await addPayment({ sourceAccountId: loan.id, dueDate: '2026-02-10', status: 'skipped', paidOn: null, amount: null });

        const response = await overdue(orgId).expect(200);
        const nominals = response.body.occurrences.map((row: Body) => row.nominal_date);

        expect(nominals).not.toContain('2026-01-10');
        expect(nominals).not.toContain('2026-02-10');
        expect(nominals).toContain('2026-03-10');
      });

      it('answers an empty envelope when nothing is overdue', async () => {
        await debt(orgId, { bills_from: '2099-01-01' });

        expect((await overdue(orgId).expect(200)).body).toEqual({ occurrences: [], totals: [] });
      });
    });
  });
});
