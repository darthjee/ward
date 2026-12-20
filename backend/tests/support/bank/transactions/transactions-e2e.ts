import type { INestApplication } from '@nestjs/common';
import { ALICE, createAccount } from '../build-bank-test-app.js';

// Constants and request helpers shared by the transaction route e2e specs (`transactions`,
// `transactions.not-found`, `transactions.ledger`). The account helper reads `app` lazily: the
// specs assign it in `beforeAll`.

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {number} offsetDays - Days from now (negative for the past).
 * @returns {string} The UTC calendar day `offsetDays` from now, as `YYYY-MM-DD`.
 */
export const isoDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);

/**
 * @param {string} prefix - The owner prefix (`/bank` or `/orgs/:id/bank`).
 * @param {number | string} accountId - The account id.
 * @param {number | string} [transactionId] - The transaction id, omitted for the collection route.
 * @returns {string} The transaction collection or member path.
 */
export function transactionPath(prefix: string, accountId: number | string, transactionId?: number | string): string {
  return transactionId === undefined
    ? `${prefix}/accounts/${accountId}/transactions.json`
    : `${prefix}/accounts/${accountId}/transactions/${transactionId}.json`;
}

/**
 * Builds the account factory of a transaction spec: Alice's account, opened on 2026-01-01 by default.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @returns {(orgId?: number | null, fields?: object) => Promise<number>} Creates an account and resolves its id.
 */
export function newTransactionAccount(getApp: () => INestApplication) {
  return async (orgId: number | null = null, fields: object = {}): Promise<number> =>
    (await createAccount(getApp(), ALICE, orgId, { opening_date: '2026-01-01', ...fields })).id;
}
