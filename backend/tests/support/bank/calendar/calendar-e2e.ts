import type { INestApplication } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { ProviderBill } from '../../../../src/bank/entities/provider-bill.entity.js';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Helpers shared by the `calendar` e2e specs (`calendar.range`, `calendar.overdue`, `calendar.owner-contexts`)
// — bills.md, *Routes and permissions*, and the decisions of #56. January 2026: the 5th is a
// Monday, the 10th a Saturday (effective 12th).

/** The January 2026 calendar query string. */
export const JANUARY = 'from=2026-01-01&to=2026-01-31';

/** The app and repositories of one spec file, read lazily because both are built in `beforeAll`. */
export type CalendarTestApp = () => { app: INestApplication; repos: InMemoryBankRepos };

/**
 * Empties every in-memory repository, so each case starts from a blank database.
 * @param {InMemoryBankRepos} repos - The spec's in-memory repositories.
 * @returns {void}
 */
export function clearRepos(repos: InMemoryBankRepos): void {
  for (const repo of Object.values(repos) as Array<{ rows: unknown[] }>) {
    repo.rows.length = 0;
  }
}

/**
 * @param {CalendarTestApp} current - Returns the spec's app and repositories.
 * @returns {object} The calendar seeding and request helpers, all acting as Alice unless a user is given.
 */
export function calendarE2e(current: CalendarTestApp) {
  const source = async (orgId: number | null, type: string, nested: Body, fields: Body = {}, user = ALICE) =>
    createAccount(current().app, user, orgId, { type, name: uniqueName(type), [type]: nested, ...fields });
  const debt = (orgId: number | null, nested: Body = {}, fields: Body = {}) =>
    source(orgId, 'debt', { due_day: 10, instalment_amount: '500.00', bills_from: '2026-01-01', ...nested }, fields);
  // A card closing on the 5th, due on the 15th, billing from January 2026, its ledger anchored there.
  const card = (orgId: number | null, nested: Body = {}, fields: Body = {}) =>
    source(orgId, 'credit_card', { closing_day: 5, due_day: 15, bills_from: '2026-01-01', ...nested }, { opening_date: '2026-01-01', ...fields });
  const spend = (orgId: number | null, id: number, date: string, amount: string) =>
    send(current().app, 'post', `${base(orgId)}/accounts/${id}/transactions.json`, ALICE, { date, amount, description: `${date} ${amount}` })
      .expect(201);
  // A provider with one recurring bill named after it (none when `due_day` is null), added through
  // `/provider-bills.json`: the provider itself carries no schedule.
  const provider = async (orgId: number | null, schedule: Body = {}, fields: Body = {}) => {
    const account = await createAccount(current().app, ALICE, orgId, { type: 'provider_expense', name: uniqueName('provider_expense'), ...fields });
    const bill = Object.fromEntries(Object.entries({ due_day: 5, expected_amount: '200.00', bills_from: '2026-01-01', ...schedule })
      .filter(([, value]) => value !== null));

    if (bill.due_day !== undefined) {
      await send(current().app, 'post', `${base(orgId)}/accounts/${account.id}/provider-bills.json`, ALICE, { kind: 'recurring', description: account.name, ...bill })
        .expect(201);
    }

    return account;
  };
  const calendar = (orgId: number | null, query = JANUARY, user = ALICE) =>
    send(current().app, 'get', `${base(orgId)}/calendar.json?${query}`, user);
  const overdue = (orgId: number | null, user = ALICE) => send(current().app, 'get', `${base(orgId)}/calendar/overdue.json`, user);
  const addBill = (fields: Partial<ProviderBill>) =>
    current().repos.bills.save(Object.assign(new ProviderBill(), { payingAccountId: null, kind: 'one_off', expectedAmount: 5000n, description: 'Tax', notes: null, ...fields }));
  const recurringOf = async (providerId: number) =>
    (await current().repos.bills.find({ where: { providerAccountId: providerId, kind: 'recurring' } }))[0] as ProviderBill;
  const addPayment = (fields: Partial<BillPayment>) =>
    current().repos.billPayments.save(Object.assign(new BillPayment(), {
      billId: null,
      status: 'paid',
      paidOn: '2026-01-12',
      amount: 49000n,
      payingAccountId: null,
      paymentTransactionId: null,
      withdrawalTransactionId: null,
      chargeTransactionId: null,
      ...fields,
    }));
  const addProviderPayment = async (providerId: number, fields: Partial<BillPayment>) =>
    addPayment({ sourceAccountId: providerId, providerBillId: (await recurringOf(providerId)).id, ...fields });
  const archive = (orgId: number | null, id: number) =>
    send(current().app, 'post', `${base(orgId)}/accounts/${id}/archive.json`, ALICE).expect(200);

  return { source, debt, card, spend, provider, calendar, overdue, addBill, recurringOf, addPayment, addProviderPayment, archive };
}

/** The helpers returned by {@link calendarE2e}. */
export type CalendarE2e = ReturnType<typeof calendarE2e>;
