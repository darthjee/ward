import type { INestApplication } from '@nestjs/common';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { uniqueName } from '../bank-e2e.js';
import { ALICE, base, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';
import { type TransferAccount, transferE2e } from '../transfers/transfers-e2e.js';

// Rows, requests and stored-state readers shared by the transfer link e2e specs (`transfer-links`,
// `transfer-links.rejections`, `transfer-links.owner-matrix`). The helpers read `app` / `repos`
// lazily: the specs assign them in `beforeAll`.

/** Two fresh accounts with a -150.00 row (`out`) on the source and a 150.00 row (`into`) on the destination. */
export interface TransferLinkPair {
  source: TransferAccount;
  destination: TransferAccount;
  out: number;
  into: number;
}

/**
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {number | string} accountId - The path account.
 * @param {number | string} transactionId - The path row.
 * @returns {string} The link route of the row.
 */
export const linkPath = (orgId: number | null, accountId: number | string, transactionId: number | string): string =>
  `${base(orgId)}/accounts/${accountId}/transactions/${transactionId}/transfer.json`;

/**
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {number} accountId - The row's account.
 * @param {number} id - The row.
 * @returns {string} The route of the row.
 */
export const transactionPath = (orgId: number | null, accountId: number, id: number): string =>
  `${base(orgId)}/accounts/${accountId}/transactions/${id}.json`;

/**
 * Builds the transfer link helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {object} The helpers.
 */
export function transferLinkE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos) {
  const { account, archive } = transferE2e(getApp, getRepos);
  const row = async (orgId: number | null, accountId: number, amount: string, user = ALICE): Promise<number> =>
    (await send(getApp(), 'post', `${base(orgId)}/accounts/${accountId}/transactions.json`, user, {
      date: '2026-01-10', amount, description: 'Row',
    }).expect(201)).body.id as number;
  const stored = (id: number): Transaction =>
    getRepos().transactions.rows.find((candidate) => candidate.id === id) as Transaction;

  return {
    account,
    archive,
    row,
    stored,
    link: (orgId: number | null, accountId: number | string, transactionId: number | string, counterpartId: unknown, user = ALICE) =>
      send(getApp(), 'post', linkPath(orgId, accountId, transactionId), user, { counterpart_transaction_id: counterpartId }),
    unlink: (orgId: number | null, accountId: number | string, transactionId: number | string, user = ALICE) =>
      send(getApp(), 'delete', linkPath(orgId, accountId, transactionId), user),
    storedAccount: (id: number) =>
      getRepos().accounts.rows.find((candidate) => candidate.id === id) as { archivedAt: Date | null },
    /** The number of stored transfers and the transfer of every stored transaction. */
    written: () => [getRepos().transfers.rows.length, getRepos().transactions.rows.map((candidate) => candidate.transferId)],
    pair: async (orgId: number | null): Promise<TransferLinkPair> => {
      const source = await account(orgId, { name: uniqueName('Checking') });
      const destination = await account(orgId, { name: uniqueName('Savings') });

      return { source, destination, out: await row(orgId, source.id, '-150.00'), into: await row(orgId, destination.id, '150.00') };
    },
    /** Ticks the row on a new statement of its account, finished or open; returns the statement. */
    tick: async (accountId: number, transactionId: number, finished: boolean): Promise<number> => {
      const { reconciliations } = getRepos();
      const statement = await reconciliations.save(reconciliations.create({
        accountId, statementDate: '2026-01-31', statementBalance: 0n, reconciledAt: finished ? new Date('2026-02-01T00:00:00Z') : null,
      }));
      stored(transactionId).reconciliationId = statement.id;

      return statement.id;
    },
  };
}
