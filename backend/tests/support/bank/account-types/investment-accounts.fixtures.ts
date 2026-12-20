import type { INestApplication } from '@nestjs/common';
import type { AccountRoute } from './account-type-e2e.js';
import { accountTypeSpec, type AccountTypeSpec } from './account-type-spec.js';
import type { InvestmentDetails } from '../../../../src/bank/entities/investment-details.entity.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Static data and request helpers shared by the investment account e2e specs (main, `validation`).

export const NULL_INVESTMENT = {
  kind: null,
  yield_rate: null,
  yield_period: null,
  maturity_date: null,
  liquidity_days: null,
};

export const FULL_INVESTMENT = {
  kind: 'fixed_income',
  yield_rate: '1.1',
  yield_period: 'monthly',
  maturity_date: '2030-01-15',
  liquidity_days: 30,
};

export const KINDS = ['fixed_income', 'fund', 'stocks', 'savings', 'pension', 'crypto', 'other'];

export const INVESTMENT_ROUTES: AccountRoute[] = [
  ['GET detail', 'get', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['PATCH investment', 'patch', (prefix, id) => `${prefix}/accounts/${id}.json`, { investment: { liquidity_days: 5 } }],
  ['DELETE', 'delete', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['POST archive', 'post', (prefix, id) => `${prefix}/accounts/${id}/archive.json`],
  ['POST unarchive', 'post', (prefix, id) => `${prefix}/accounts/${id}/unarchive.json`],
  ['GET transactions', 'get', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`],
  ['POST transaction', 'post', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`, {
    date: '2026-01-02',
    amount: '10.00',
    description: 'Application',
  }],
];

/**
 * Builds the investment request helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {AccountTypeSpec<InvestmentDetails>} The helpers (`create` makes a "CDB" investment).
 */
export function investmentSpec(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos): AccountTypeSpec<InvestmentDetails> {
  return accountTypeSpec({
    type: 'investment',
    seed: 'CDB',
    details: (repos) => repos.investmentDetails,
    transaction: { amount: '10.00', description: 'Application' },
    getApp,
    getRepos,
  });
}
