import type { INestApplication } from '@nestjs/common';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';

// Accounts and requests shared by the investment history e2e specs. The helpers read `app`
// lazily: the specs assign it in `beforeAll`.

/**
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {number | string} accountId - The account id.
 * @param {string} [query] - The query string, with its `?`.
 * @returns {string} The history route.
 */
export const historyPath = (orgId: number | null, accountId: number | string, query = ''): string =>
  `${base(orgId)}/accounts/${accountId}/history.json${query}`;

/**
 * Builds the history helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @returns {object} The helpers.
 */
export function historyE2e(getApp: () => INestApplication) {
  return {
    /** A fresh investment account opened on 2026-01-01, owned by Alice unless a user is given. */
    investment: async (orgId: number | null = null, fields: Body = {}, user = ALICE): Promise<number> =>
      (await createAccount(getApp(), user, orgId, {
        name: uniqueName('Fund'), type: 'investment', opening_date: '2026-01-01', ...fields,
      })).id,
    /** Creates a transaction and resolves its id. */
    row: async (orgId: number | null, accountId: number, date: string, amount: string, classification?: string) =>
      (await send(getApp(), 'post', `${base(orgId)}/accounts/${accountId}/transactions.json`, ALICE, {
        date, amount, description: 'Row', ...(classification ? { classification } : {}),
      }).expect(201)).body.id as number,
    history: (orgId: number | null, accountId: number | string, query = '', user = ALICE) =>
      send(getApp(), 'get', historyPath(orgId, accountId, query), user),
  };
}
