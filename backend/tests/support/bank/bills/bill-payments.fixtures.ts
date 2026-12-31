import type { INestApplication } from '@nestjs/common';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';

// Builders, paths and request wrappers shared by the bill-payments e2e specs (`pay`, `undo`,
// `history`). Each one reads only `app`; the readers of the in-memory repos live in
// `bill-payments.repo-queries.ts`.

export const regular = (app: INestApplication, orgId: number | null, fields: Body = {}, user = ALICE) =>
  createAccount(app, user, orgId, { name: uniqueName('Checking'), opening_date: '2026-01-01', ...fields });
export const debt = (app: INestApplication, orgId: number | null, nested: Body = {}, fields: Body = {}, user = ALICE) =>
  createAccount(app, user, orgId, {
    type: 'debt',
    name: uniqueName('Loan'),
    debt: { due_day: 10, instalment_amount: '500.00', bills_from: '2026-01-01', ...nested },
    ...fields,
  });
// A card closing on the 5th, due on the 15th, billing from January 2026, its ledger anchored there.
export const card = (app: INestApplication, orgId: number | null, nested: Body = {}, fields: Body = {}, user = ALICE) =>
  createAccount(app, user, orgId, {
    type: 'credit_card',
    name: uniqueName('Card'),
    opening_date: '2026-01-01',
    credit_card: { closing_day: 5, due_day: 15, bills_from: '2026-01-01', ...nested },
    ...fields,
  });
export const spend = (app: INestApplication, orgId: number | null, accountId: number, date: string, amount: string) =>
  send(app, 'post', `${base(orgId)}/accounts/${accountId}/transactions.json`, ALICE, { date, amount, description: `${date} ${amount}` })
    .expect(201);
// A provider with one recurring bill named after it (none when `due_day` is null), added through
// `/provider-bills.json`: the provider itself carries no schedule.
export const provider = async (app: INestApplication, orgId: number | null, schedule: Body = {}, fields: Body = {}, user = ALICE) => {
  const account = await createAccount(app, user, orgId, { type: 'provider_expense', name: uniqueName('Vivo'), ...fields });
  const bill = Object.fromEntries(Object.entries({ due_day: 5, expected_amount: '200.00', bills_from: '2026-01-01', ...schedule })
    .filter(([, value]) => value !== null));

  if (bill.due_day !== undefined) {
    await send(app, 'post', `${base(orgId)}/accounts/${account.id}/provider-bills.json`, user, { kind: 'recurring', description: account.name, ...bill })
      .expect(201);
  }

  return account;
};
export const occurrencePath = (orgId: number | null, accountId: number | string, dueDate: string) =>
  `${base(orgId)}/accounts/${accountId}/occurrences/${dueDate}/payment.json`;
export const billPaymentPath = (orgId: number | null, id: number | string) => `${base(orgId)}/bills/${id}/payment.json`;
export const perBillPath = (orgId: number | null, id: number | string, dueDate: string) =>
  `${base(orgId)}/provider-bills/${id}/occurrences/${dueDate}/payment.json`;
export const pay = (app: INestApplication, orgId: number | null, accountId: number | string, dueDate: string, body: Body, user = ALICE) =>
  send(app, 'post', occurrencePath(orgId, accountId, dueDate), user, body);
export const undo = (app: INestApplication, orgId: number | null, accountId: number | string, dueDate: string, user = ALICE) =>
  send(app, 'delete', occurrencePath(orgId, accountId, dueDate), user);
export const payBill = (app: INestApplication, orgId: number | null, id: number | string, dueDate: string, body: Body, user = ALICE) =>
  send(app, 'post', perBillPath(orgId, id, dueDate), user, body);
export const undoBill = (app: INestApplication, orgId: number | null, id: number | string, dueDate: string, user = ALICE) =>
  send(app, 'delete', perBillPath(orgId, id, dueDate), user);
export const history = (app: INestApplication, orgId: number | null, accountId: number | string, query = '') =>
  send(app, 'get', `${base(orgId)}/accounts/${accountId}/bill-payments.json${query}`, ALICE);
export const addRecurring = async (app: INestApplication, orgId: number | null, providerId: number, fields: Body = {}) =>
  (await send(app, 'post', `${base(orgId)}/accounts/${providerId}/provider-bills.json`, ALICE, {
    kind: 'recurring', description: uniqueName('Plan'), due_day: 5, bills_from: '2026-01-01', ...fields,
  }).expect(201)).body;
export const paid = (payingId: number, fields: Body = {}) =>
  ({ status: 'paid', paid_on: '2026-01-12', amount: '490.00', paying_account_id: payingId, ...fields });
export const createBill = async (app: INestApplication, orgId: number | null, providerId: number, payingId: number, fields: Body = {}) =>
  (await send(app, 'post', `${base(orgId)}/bills.json`, ALICE, {
    provider_account_id: providerId,
    paying_account_id: payingId,
    due_date: '2026-01-20',
    amount: '80.00',
    description: 'IPVA',
    ...fields,
  }).expect(201)).body;
export const calendarRow = async (app: INestApplication, orgId: number | null, accountId: number, query = 'from=2026-01-01&to=2026-01-31') =>
  ((await send(app, 'get', `${base(orgId)}/calendar.json?${query}`, ALICE).expect(200)).body.occurrences as Body[])
    .find((row) => (row.source_account as Body).id === accountId && row.kind !== 'bill');
export const archive = (app: INestApplication, orgId: number | null, id: number) =>
  send(app, 'post', `${base(orgId)}/accounts/${id}/archive.json`, ALICE).expect(200);
export const unarchive = (app: INestApplication, orgId: number | null, id: number) =>
  send(app, 'post', `${base(orgId)}/accounts/${id}/unarchive.json`, ALICE).expect(200);
