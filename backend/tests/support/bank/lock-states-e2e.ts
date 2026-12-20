import type { INestApplication } from '@nestjs/common';
import { ALICE, send } from './build-bank-test-app.js';
import type { ReconciliationClient } from './reconciliations/reconciliation-e2e.js';

// Row states and request helpers shared by the reconciliation lock e2e specs (`transaction-locks`,
// `transaction-locks.concurrency`, `transfer-locks`): a ledger row moved to uncleared, ticked or
// cleared through the API, and the `PATCH` / `DELETE .../transactions/:id.json` requests.

export type RowState = 'uncleared' | 'ticked' | 'cleared';

export const STATEMENT_DATE = '2026-01-31';

/**
 * Moves a ledger row to the given state: an open statement dated {@link STATEMENT_DATE} ticking it
 * (`ticked`), then finished (`cleared`).
 * @param {ReconciliationClient} client - The reconciliation client of the row's context.
 * @param {number} accountId - The row's account.
 * @param {number} id - The row.
 * @param {string} balance - The statement balance once the row is ticked.
 * @param {RowState} state - The target state.
 * @returns {Promise<number | null>} The statement ticking the row, or `null` when uncleared.
 */
export async function reconcileRow(
  client: ReconciliationClient,
  accountId: number,
  id: number,
  balance: string,
  state: RowState,
): Promise<number | null> {
  if (state === 'uncleared') return null;

  const statement = await client.open(accountId, STATEMENT_DATE, balance);
  await client.ticks(accountId, statement, { tick: [id] }).expect(200);

  if (state === 'cleared') {
    await client.finish(accountId, statement).expect(200);
  }

  return statement;
}

/**
 * @param {INestApplication} app - The app.
 * @param {string} base - The owner prefix (`/bank` or `/orgs/:id/bank`).
 * @returns {object} The `PATCH` / `DELETE` requests on a transaction, acting as Alice unless a user is given.
 */
export function transactionRequests(app: INestApplication, base: string) {
  const path = (accountId: number, id: number): string => `${base}/accounts/${accountId}/transactions/${id}.json`;

  return {
    path,
    patch: (accountId: number, id: number, body: object, user = ALICE) => send(app, 'patch', path(accountId, id), user, body),
    remove: (accountId: number, id: number, user = ALICE) => send(app, 'delete', path(accountId, id), user),
  };
}
