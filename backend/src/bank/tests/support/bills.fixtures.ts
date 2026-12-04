import type { INestApplication } from '@nestjs/common';
import { ALICE, base, createAccount, send } from './build-bank-test-app.js';
import type { Body } from './reconciliation-e2e.js';
import { uniqueName } from './bill-payments.fixtures.js';

// Builders, paths and request wrappers shared by the one-off bills e2e specs (`crud`, `not-found`,
// `races`). Each one reads only `app`; the repo access lives in `bills.repo-queries.ts`.

export type { Body } from './reconciliation-e2e.js';
export { ACCOUNT_NOT_FOUND, CONTEXTS, uniqueName } from './bill-payments.fixtures.js';

export const DUE_DATE = '2026-03-10';
export const PAID_AMOUNT = 15050n;

export const provider = (app: INestApplication, orgId: number | null, fields: Body = {}, user = ALICE) =>
  createAccount(app, user, orgId, { type: 'provider_expense', name: uniqueName('Provider'), ...fields });
export const regular = (app: INestApplication, orgId: number | null, fields: Body = {}, user = ALICE) =>
  createAccount(app, user, orgId, { name: uniqueName('Checking'), ...fields });
export const post = (app: INestApplication, orgId: number | null, body: Body, user = ALICE) =>
  send(app, 'post', `${base(orgId)}/bills.json`, user, body);
export const billPath = (orgId: number | null, id: number | string) => `${base(orgId)}/bills/${id}.json`;
export const setup = async (app: INestApplication, orgId: number | null) => {
  const fee = await provider(app, orgId);
  const paying = await regular(app, orgId);
  const body = {
    provider_account_id: fee.id,
    paying_account_id: paying.id,
    due_date: DUE_DATE,
    amount: '150.5',
    description: '  Car tax  ',
    notes: 'yearly',
  };
  return { fee, paying, body };
};
export const createBill = async (app: INestApplication, orgId: number | null, fields: Body = {}) => {
  const { fee, paying, body } = await setup(app, orgId);
  const created = await post(app, orgId, { ...body, ...fields }).expect(201);
  return { fee, paying, bill: created.body };
};
