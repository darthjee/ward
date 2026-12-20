import type { INestApplication } from '@nestjs/common';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Accounts, requests and error shapes shared by the transfer e2e specs (`transfers`,
// `transfers.rejections`, `transfers.owner-matrix`, `transfer-links*`). The helpers read `app` /
// `repos` lazily: the specs assign them in `beforeAll`.

export type TransferAccount = Body & { id: number };

/**
 * @param {string} code - The error code.
 * @param {number} statusCode - The HTTP status.
 * @param {Body} extra - Extra fields expected in the `error` object.
 * @returns {object} The expected error response body, without its timestamp.
 */
export const errorBody = (code: string, statusCode: number, extra: Body = {}) =>
  ({ error: { code, message: expect.any(String), ...extra }, statusCode });

/**
 * Builds the transfer helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {object} The helpers.
 */
export function transferE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos) {
  const transfersPath = (orgId: number | null, accountId: number | string): string =>
    `${base(orgId)}/accounts/${accountId}/transfers.json`;
  const ledgerPath = (orgId: number | null, accountId: number): string =>
    `${base(orgId)}/accounts/${accountId}/transactions.json`;

  return {
    transfersPath,
    /** A fresh account opened on 2026-01-01, owned by Alice unless a user is given. */
    account: (orgId: number | null, fields: Body = {}, user = ALICE): Promise<TransferAccount> =>
      createAccount(getApp(), user, orgId, { name: uniqueName('Account'), opening_date: '2026-01-01', ...fields }),
    archive: (orgId: number | null, accountId: number) =>
      send(getApp(), 'post', `${base(orgId)}/accounts/${accountId}/archive.json`, ALICE).expect(200),
    post: (orgId: number | null, sourceId: number | string, payload: Body, user = ALICE) =>
      send(getApp(), 'post', transfersPath(orgId, sourceId), user, payload),
    ledger: async (orgId: number | null, accountId: number) =>
      (await send(getApp(), 'get', ledgerPath(orgId, accountId), ALICE).expect(200)).body,
    /** A transfer body moving 150.00 on 2026-01-10 to the destination. */
    body: (destinationId: number, fields: Body = {}): Body => ({
      destination_account_id: destinationId, amount: '150.00', date: '2026-01-10', ...fields,
    }),
    /** The number of stored transfers and transactions. */
    written: () => [getRepos().transfers.rows.length, getRepos().transactions.rows.length],
  };
}
