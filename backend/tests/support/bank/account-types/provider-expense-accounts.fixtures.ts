import type { INestApplication } from '@nestjs/common';
import type { AccountRoute } from './account-type-e2e.js';
import { accountTypeSpec, type AccountTypeSpec } from './account-type-spec.js';
import type { ProviderExpenseDetails } from '../../../../src/bank/entities/provider-expense-details.entity.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Static data and request helpers shared by the provider-expense account e2e specs (main,
// `validation`, `schedule`, `bills-summary`).

export const DEFAULT_PROVIDER_EXPENSE = { for_accountant: true, provider_tax_id: null };

export const FULL_PROVIDER_EXPENSE = { for_accountant: false, provider_tax_id: '12.345.678/0001-90' };

export const FULL_PROVIDER_EXPENSE_RESPONSE = FULL_PROVIDER_EXPENSE;

// The seven provider-level schedule keys dropped by the contract step (#125): each is a 400 when
// nested in `provider_expense`, even with a valid value.
export const SCHEDULE_FIELDS: Array<[string, unknown]> = [
  ['expected_amount', '200.00'],
  ['charge_frequency', 'monthly'],
  ['due_day', 10],
  ['due_month', 3],
  ['bills_from', '2026-01-01'],
  ['show_in_calendar', true],
  ['paying_account_id', null],
];

export const PROVIDER_ROUTES: AccountRoute[] = [
  ['GET detail', 'get', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['PATCH provider_expense', 'patch', (prefix, id) => `${prefix}/accounts/${id}.json`, { provider_expense: { for_accountant: false } }],
  ['DELETE', 'delete', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['POST archive', 'post', (prefix, id) => `${prefix}/accounts/${id}/archive.json`],
  ['POST unarchive', 'post', (prefix, id) => `${prefix}/accounts/${id}/unarchive.json`],
  ['GET transactions', 'get', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`],
  ['POST transaction', 'post', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`, {
    date: '2026-01-02',
    amount: '-200.00',
    description: 'Charge',
  }],
];

/**
 * Builds the provider-expense request helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {AccountTypeSpec<ProviderExpenseDetails>} The helpers (`create` makes an "Accountant" provider).
 */
export function providerExpenseSpec(
  getApp: () => INestApplication,
  getRepos: () => InMemoryBankRepos,
): AccountTypeSpec<ProviderExpenseDetails> {
  return accountTypeSpec({
    type: 'provider_expense',
    seed: 'Accountant',
    details: (repos) => repos.providerExpenseDetails,
    transaction: { amount: '-10.00', description: 'Charge' },
    getApp,
    getRepos,
  });
}
