import type { INestApplication } from '@nestjs/common';
import type { ProviderExpenseDetails } from '../../../../src/bank/entities/provider-expense-details.entity.js';
import type { Transaction } from '../../../../src/bank/entities/transaction.entity.js';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Constants and request helpers shared by the accountant hand-off e2e specs (`preview`, `mark`,
// `transactions`). The helpers read `app` / `repos` lazily: the specs assign them in `beforeAll`.

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {number} offsetDays - Days from now (negative for the past).
 * @returns {string} The UTC calendar day `offsetDays` from now, as `YYYY-MM-DD`.
 */
export const isoDay = (offsetDays: number): string => new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);

export const OCTOBER = 'from=2026-10-01&to=2026-10-31';

export const VALIDATION_FAILED = { code: 'VALIDATION_FAILED', message: expect.any(String) };

/**
 * Wipes the account and transaction rows, so each accountant test starts from an empty bank.
 * @param {InMemoryBankRepos} repos - The spec's in-memory repositories.
 * @returns {void}
 */
export function resetBankRows(repos: InMemoryBankRepos): void {
  repos.transactions.rows.splice(0);
  repos.providerExpenseDetails.rows.splice(0);
  repos.debtDetails.rows.splice(0);
  repos.investmentDetails.rows.splice(0);
  repos.accounts.rows.splice(0);
}

/**
 * Builds the accountant hand-off request helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {object} The helpers.
 */
export function accountantE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos) {
  const transactionsPath = (orgId: number | null, accountId: number) => `${base(orgId)}/accounts/${accountId}/transactions.json`;
  const preview = (orgId: number | null, query: string) => send(getApp(), 'get', `${base(orgId)}/accountant/charges.json?${query}`, ALICE);
  const rowOf = (id: number) => getRepos().transactions.rows.find((row) => row.id === id);

  return {
    createProvider: async (orgId: number | null, fields: Body = {}, user = ALICE): Promise<number> =>
      (await createAccount(getApp(), user, orgId, {
        type: 'provider_expense',
        name: uniqueName('Vivo'),
        bank_name: 'Vivo',
        opening_date: '2026-01-01',
        ...fields,
      })).id,
    transactionsPath,
    addTransaction: async (orgId: number | null, accountId: number, amount: string, date = '2026-10-05', user = ALICE): Promise<number> =>
      (await send(getApp(), 'post', transactionsPath(orgId, accountId), user, { date, amount, description: 'Charge' }).expect(201)).body.id,
    preview,
    mark: (orgId: number | null, action: 'sent' | 'unsent', body: object) =>
      send(getApp(), 'post', `${base(orgId)}/accountant/mark-${action}.json`, ALICE, body),
    previewIds: async (orgId: number | null, query = OCTOBER): Promise<number[]> =>
      (await preview(orgId, query).expect(200)).body.charges.map((row: { id: number }) => row.id),
    sentAtOf: (id: number) => rowOf(id)?.sentToAccountantAt ?? null,
    setSentAt: (id: number, sentAt: Date | null) => {
      (rowOf(id) as Transaction).sentToAccountantAt = sentAt;
    },
    setForAccountant: (accountId: number, value: boolean) => {
      (getRepos().providerExpenseDetails.rows.find((row) => row.accountId === accountId) as ProviderExpenseDetails).forAccountant = value;
    },
    snapshotMarks: () => getRepos().transactions.rows.map((row) => [row.id, row.sentToAccountantAt]),
  };
}
