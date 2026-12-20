import type { INestApplication } from '@nestjs/common';
import type { AccountRoute } from './account-type-e2e.js';
import { accountTypeSpec, type AccountTypeSpec } from './account-type-spec.js';
import type { DebtDetails } from '../../../../src/bank/entities/debt-details.entity.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Static data and request helpers shared by the debt account e2e specs (main, `validation`).

export const DEFAULT_DEBT = {
  interest_rate: null,
  interest_period: null,
  instalment_amount: null,
  instalment_frequency: 'monthly',
  due_day: null,
  due_month: null,
  instalment_count: null,
  bills_from: null,
  show_in_calendar: true,
  paying_account: null,
};

export const FULL_DEBT = {
  interest_rate: '1.99',
  interest_period: 'monthly',
  instalment_amount: '500.00',
  instalment_frequency: 'yearly',
  due_day: 10,
  due_month: 3,
  instalment_count: 48,
  bills_from: '2026-01-01',
  show_in_calendar: true,
};

export const FULL_DEBT_RESPONSE = { ...FULL_DEBT, paying_account: null };

export const DEBT_ROUTES: AccountRoute[] = [
  ['GET detail', 'get', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['PATCH debt', 'patch', (prefix, id) => `${prefix}/accounts/${id}.json`, { debt: { due_day: 5 } }],
  ['DELETE', 'delete', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['POST archive', 'post', (prefix, id) => `${prefix}/accounts/${id}/archive.json`],
  ['POST unarchive', 'post', (prefix, id) => `${prefix}/accounts/${id}/unarchive.json`],
  ['GET transactions', 'get', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`],
];

/**
 * Builds the debt request helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {AccountTypeSpec<DebtDetails>} The helpers (`create` makes a "Loan" debt).
 */
export function debtSpec(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos): AccountTypeSpec<DebtDetails> {
  return accountTypeSpec({
    type: 'debt',
    seed: 'Loan',
    details: (repos) => repos.debtDetails,
    transaction: { amount: '10.00', description: 'Payment' },
    getApp,
    getRepos,
  });
}
