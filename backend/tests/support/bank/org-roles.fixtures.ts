import type { INestApplication } from '@nestjs/common';
import { type Body, uniqueName } from './bank-e2e.js';
import { ALICE, base, createAccount, send } from './build-bank-test-app.js';
import { OrgRole } from '../../../src/core/owner/org-role.js';

// The route / role table of the per-role matrix of #143 (`org-roles.e2e-spec.ts`): every
// owner-scoped bank write route, with the minimum `@MinOrgRole` it needs and a `setup` that creates
// its fixtures as Alice (the organization's original owner) and answers the path and body to send.

/** The HTTP verbs of the owner-scoped bank write routes. */
export type Method = 'post' | 'patch' | 'delete';

/** The request a route case sends, once its fixtures exist. */
export interface Prepared {
  path: string;
  body?: Body;
}

/** One owner-scoped bank write route of the matrix. */
export interface RouteCase {
  label: string;
  method: Method;
  minRole: OrgRole;
  setup: (orgId: number | null) => Promise<Prepared>;
}

/** The organization roles, from the highest. */
export const ROLES = [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.USER];

/**
 * Builds the route table and the fixture helpers the org-roles spec also uses directly.
 * @param {() => INestApplication} getApp - The spec's app (read lazily: it is assigned in `beforeAll`).
 * @returns {object} `ROUTES` (33 route cases) and the `expectOk`, `regular`, `debt` and `occurrencePath` helpers.
 */
export function orgRoleRoutes(getApp: () => INestApplication) {
  // A setup request as Alice that must succeed; the failure shows the request and the answer.
  const expectOk = async (method: Method, path: string, body?: Body): Promise<Body> => {
    const response = await send(getApp(), method, path, ALICE, body);

    expect({ setup: `${method.toUpperCase()} ${path}`, status: Math.floor(response.status / 100), body: response.body })
      .toMatchObject({ status: 2 });

    return response.body as Body;
  };
  const regular = async (orgId: number | null): Promise<number> =>
    (await createAccount(getApp(), ALICE, orgId, { name: uniqueName('Checking'), opening_date: '2026-01-01' })).id;
  const debt = async (orgId: number | null): Promise<number> =>
    (await createAccount(getApp(), ALICE, orgId, {
      type: 'debt',
      name: uniqueName('Loan'),
      debt: { due_day: 10, instalment_amount: '500.00', bills_from: '2026-01-01' },
    })).id;
  const provider = async (orgId: number | null): Promise<number> =>
    (await createAccount(getApp(), ALICE, orgId, { type: 'provider_expense', name: uniqueName('Vivo'), opening_date: '2026-01-01' })).id;
  const providerBill = async (orgId: number | null): Promise<number> => {
    const providerId = await provider(orgId);
    const created = await expectOk('post', `${base(orgId)}/accounts/${providerId}/provider-bills.json`, {
      kind: 'recurring', description: uniqueName('Plan'), due_day: 5, expected_amount: '200.00', bills_from: '2026-01-01',
    });

    return created.id as number;
  };
  const bill = async (orgId: number | null): Promise<number> => {
    const created = await expectOk('post', `${base(orgId)}/bills.json`, {
      provider_account_id: await provider(orgId),
      paying_account_id: await regular(orgId),
      due_date: '2026-01-20',
      amount: '80.00',
      description: uniqueName('IPVA'),
    });

    return created.id as number;
  };
  const transaction = async (orgId: number | null, accountId: number): Promise<number> => {
    const created = await expectOk('post', `${base(orgId)}/accounts/${accountId}/transactions.json`, {
      date: '2026-01-02', amount: '-10.00', description: 'Charge',
    });

    return created.id as number;
  };
  const statementBody = { statement_date: '2026-02-28', statement_balance: '0' };
  // An account with an open statement (the regular account opens at 0, so a 0 statement balances).
  const statement = async (orgId: number | null): Promise<{ accountId: number; path: string }> => {
    const accountId = await regular(orgId);
    const created = await expectOk('post', `${base(orgId)}/accounts/${accountId}/reconciliations.json`, statementBody);

    return { accountId, path: `${base(orgId)}/accounts/${accountId}/reconciliations/${created.id as number}` };
  };
  const category = async (orgId: number | null): Promise<number> =>
    (await expectOk('post', `${base(orgId)}/categories.json`, { name: uniqueName('Food'), kind: 'expense' })).id as number;
  const skip = { status: 'skipped' };
  const occurrencePath = (orgId: number | null, accountId: number) =>
    `${base(orgId)}/accounts/${accountId}/occurrences/2026-01-10/payment.json`;
  const perBillPath = (orgId: number | null, id: number) => `${base(orgId)}/provider-bills/${id}/occurrences/2026-01-05/payment.json`;

  const ROUTES: RouteCase[] = [
    { label: 'POST accounts.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts.json`, body: { name: uniqueName('New') },
    }) },
    { label: 'PATCH accounts/:accountId.json', method: 'patch', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts/${await regular(orgId)}.json`, body: { name: uniqueName('Renamed') },
    }) },
    { label: 'DELETE accounts/:accountId.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts/${await regular(orgId)}.json`,
    }) },
    { label: 'POST accounts/:accountId/archive.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts/${await regular(orgId)}/archive.json`,
    }) },
    { label: 'POST accounts/:accountId/unarchive.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const id = await regular(orgId);
      await expectOk('post', `${base(orgId)}/accounts/${id}/archive.json`);

      return { path: `${base(orgId)}/accounts/${id}/unarchive.json` };
    } },
    { label: 'POST accounts/:accountId/transactions.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts/${await regular(orgId)}/transactions.json`,
      body: { date: '2026-01-03', amount: '-5.00', description: 'Coffee' },
    }) },
    { label: 'PATCH accounts/:accountId/transactions/:transactionId.json', method: 'patch', minRole: OrgRole.USER, setup: async (orgId) => {
      const accountId = await regular(orgId);

      return {
        path: `${base(orgId)}/accounts/${accountId}/transactions/${await transaction(orgId, accountId)}.json`,
        body: { description: 'Edited' },
      };
    } },
    { label: 'DELETE accounts/:accountId/transactions/:transactionId.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const accountId = await regular(orgId);

      return { path: `${base(orgId)}/accounts/${accountId}/transactions/${await transaction(orgId, accountId)}.json` };
    } },
    { label: 'POST bills.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/bills.json`,
      body: {
        provider_account_id: await provider(orgId),
        paying_account_id: await regular(orgId),
        due_date: '2026-02-20',
        amount: '10.00',
        description: uniqueName('Fee'),
      },
    }) },
    { label: 'PATCH bills/:id.json', method: 'patch', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/bills/${await bill(orgId)}.json`, body: { description: uniqueName('Edited') },
    }) },
    { label: 'DELETE bills/:id.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/bills/${await bill(orgId)}.json`,
    }) },
    { label: 'POST accounts/:accountId/provider-bills.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts/${await provider(orgId)}/provider-bills.json`,
      body: { kind: 'recurring', description: uniqueName('Plan'), due_day: 5, bills_from: '2026-01-01' },
    }) },
    { label: 'PATCH provider-bills/:id.json', method: 'patch', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/provider-bills/${await providerBill(orgId)}.json`, body: { description: uniqueName('Edited') },
    }) },
    { label: 'DELETE provider-bills/:id.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/provider-bills/${await providerBill(orgId)}.json`,
    }) },
    { label: 'POST accounts/:accountId/occurrences/:dueDate/payment.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: occurrencePath(orgId, await debt(orgId)), body: skip,
    }) },
    { label: 'DELETE accounts/:accountId/occurrences/:dueDate/payment.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const path = occurrencePath(orgId, await debt(orgId));
      await expectOk('post', path, skip);

      return { path };
    } },
    { label: 'POST bills/:id/payment.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/bills/${await bill(orgId)}/payment.json`, body: skip,
    }) },
    { label: 'DELETE bills/:id/payment.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const path = `${base(orgId)}/bills/${await bill(orgId)}/payment.json`;
      await expectOk('post', path, skip);

      return { path };
    } },
    { label: 'POST provider-bills/:id/occurrences/:dueDate/payment.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: perBillPath(orgId, await providerBill(orgId)), body: skip,
    }) },
    { label: 'DELETE provider-bills/:id/occurrences/:dueDate/payment.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const path = perBillPath(orgId, await providerBill(orgId));
      await expectOk('post', path, skip);

      return { path };
    } },
    { label: 'POST accountant/mark-sent.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/accountant/mark-sent.json`,
      body: { transaction_ids: [await transaction(orgId, await provider(orgId))] },
    }) },
    { label: 'POST accountant/mark-unsent.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => {
      const ids = [await transaction(orgId, await provider(orgId))];
      await expectOk('post', `${base(orgId)}/accountant/mark-sent.json`, { transaction_ids: ids });

      return { path: `${base(orgId)}/accountant/mark-unsent.json`, body: { transaction_ids: ids } };
    } },
    { label: 'POST accounts/:accountId/reconciliations.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${base(orgId)}/accounts/${await regular(orgId)}/reconciliations.json`, body: statementBody,
    }) },
    { label: 'PATCH accounts/:accountId/reconciliations/:id.json', method: 'patch', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${(await statement(orgId)).path}.json`, body: { statement_balance: '0' },
    }) },
    { label: 'DELETE accounts/:accountId/reconciliations/:id.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${(await statement(orgId)).path}.json`,
    }) },
    { label: 'PATCH accounts/:accountId/reconciliations/:id/ticks.json', method: 'patch', minRole: OrgRole.USER, setup: async (orgId) => {
      const { accountId, path } = await statement(orgId);

      return { path: `${path}/ticks.json`, body: { tick: [await transaction(orgId, accountId)] } };
    } },
    { label: 'POST accounts/:accountId/reconciliations/:id/finish.json', method: 'post', minRole: OrgRole.USER, setup: async (orgId) => ({
      path: `${(await statement(orgId)).path}/finish.json`, body: {},
    }) },
    { label: 'POST accounts/:accountId/reconciliations/:id/undo.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const { path } = await statement(orgId);
      await expectOk('post', `${path}/finish.json`, {});

      return { path: `${path}/undo.json`, body: {} };
    } },
    { label: 'POST categories.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/categories.json`, body: { name: uniqueName('New'), kind: 'income' },
    }) },
    { label: 'PATCH categories/:categoryId.json', method: 'patch', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/categories/${await category(orgId)}.json`, body: { name: uniqueName('Renamed') },
    }) },
    { label: 'DELETE categories/:categoryId.json', method: 'delete', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/categories/${await category(orgId)}.json`,
    }) },
    { label: 'POST categories/:categoryId/archive.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => ({
      path: `${base(orgId)}/categories/${await category(orgId)}/archive.json`,
    }) },
    { label: 'POST categories/:categoryId/unarchive.json', method: 'post', minRole: OrgRole.ADMIN, setup: async (orgId) => {
      const id = await category(orgId);
      await expectOk('post', `${base(orgId)}/categories/${id}/archive.json`);

      return { path: `${base(orgId)}/categories/${id}/unarchive.json` };
    } },
  ];

  return { ROUTES, expectOk, regular, debt, occurrencePath };
}
