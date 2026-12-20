import type { INestApplication } from '@nestjs/common';
import { ALICE, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';
import { reconcileRow, type RowState, transactionRequests } from '../lock-states-e2e.js';
import { reconciliationClient, type ReconciliationClient } from '../reconciliations/reconciliation-e2e.js';

// The linked-transfer fixtures and per-context closure shared by the transfer lock e2e specs
// (`transfer-locks`, `transfer-locks.delete`). Each transfer moves 150.00 on 2026-01-10 between two
// fresh accounts opened on 2026-01-01 with 1000.00. The helpers read `app` / `repos` lazily: the
// specs assign them in `beforeAll`.

export type SideName = 'source' | 'destination';

export interface Leg {
  accountId: number;
  id: number;
  /** The statement the leg is ticked on, if any. */
  statement: number | null;
}

export type Pair = Record<SideName, Leg> & { transferId: number };

/** Each side's statement balance once its leg is ticked. */
const BALANCES: Record<SideName, string> = { source: '850.00', destination: '1150.00' };
/** The leg's amount with its sign flipped. */
export const FLIPPED: Record<SideName, string> = { source: '150.00', destination: '-150.00' };
/** A changed amount keeping the leg's sign. */
export const CHANGED: Record<SideName, string> = { source: '-200.00', destination: '200.00' };
/** The stored amounts of the addressed and the other leg once {@link CHANGED} is mirrored. */
export const MIRRORED: Record<SideName, [bigint, bigint]> = { source: [-20000n, 20000n], destination: [20000n, -20000n] };
export const OTHER: Record<SideName, SideName> = { source: 'destination', destination: 'source' };
export const SIDES: SideName[] = ['source', 'destination'];

/**
 * @param {string} code - The error code.
 * @param {number} statusCode - The HTTP status.
 * @param {unknown} message - The expected message (a string or an asymmetric matcher).
 * @returns {object} The expected error response body.
 */
export const errorBody = (code: string, statusCode: number, message: unknown) => ({
  error: { code, message }, statusCode, timestamp: expect.any(String),
});

export const COUNTERPART_CLEARED = errorBody(
  'TRANSFER_COUNTERPART_CLEARED', 409, 'The other side of this transfer is cleared — undo its statement first.',
);

/**
 * Builds the transfer lock helpers of one context.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @returns {object} The helpers.
 */
export function transferLockE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos, orgId: number | null) {
  const api = (): ReconciliationClient => reconciliationClient(getApp(), orgId);
  const accountPath = (accountId: number): string => `${api().base}/accounts/${accountId}`;
  const requests = () => transactionRequests(getApp(), api().base);
  const rowOf = (id: number) => getRepos().transactions.rows.find((row) => row.id === id);
  const transferOf = (id: number) => getRepos().transfers.rows.find((row) => row.id === id);

  async function transfer(states: Partial<Record<SideName, RowState>> = {}): Promise<Pair> {
    const client = api();
    const source = await client.account();
    const destination = await client.account();
    const created = (await send(getApp(), 'post', `${accountPath(source.id)}/transfers.json`, ALICE, {
      destination_account_id: destination.id, amount: '150.00', date: '2026-01-10',
    }).expect(201)).body.transfer;
    const pair: Pair = {
      transferId: created.id,
      source: { accountId: source.id, id: created.source.id, statement: null },
      destination: { accountId: destination.id, id: created.destination.id, statement: null },
    };

    for (const side of SIDES) {
      pair[side].statement = await reconcileRow(client, pair[side].accountId, pair[side].id, BALANCES[side], states[side] ?? 'uncleared');
    }

    return pair;
  }

  return {
    api,
    rowOf,
    transferOf,
    transfer,
    /** `PATCH`es the leg as Alice. */
    patch: (leg: Leg, body: object) => requests().patch(leg.accountId, leg.id, body),
    /** `DELETE`s the leg as Alice. */
    remove: (leg: Leg) => requests().remove(leg.accountId, leg.id),
    ledger: async (accountId: number) =>
      (await send(getApp(), 'get', `${accountPath(accountId)}/transactions.json`, ALICE).expect(200)).body,
    balanceOf: async (accountId: number): Promise<string> =>
      (await send(getApp(), 'get', `${accountPath(accountId)}.json`, ALICE).expect(200)).body.balance,
    /** Asserts the pair still holds its original amounts and its transfer. */
    expectUntouched: (pair: Pair): void => {
      expect(rowOf(pair.source.id)?.amount).toBe(-15000n);
      expect(rowOf(pair.destination.id)?.amount).toBe(15000n);
      expect(transferOf(pair.transferId)).toBeDefined();
    },
  };
}
