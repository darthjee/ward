import type { INestApplication } from '@nestjs/common';
import type { AccountRoute } from './account-type-e2e.js';
import { accountTypeSpec, type AccountTypeSpec } from './account-type-spec.js';
import type { CreditCardDetails } from '../../../../src/bank/entities/credit-card-details.entity.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Static data and request helpers shared by the credit card account e2e specs (main, `validation`).

export const DEFAULT_CARD = {
  closing_day: null,
  due_day: null,
  bills_from: null,
  show_in_calendar: true,
  paying_account: null,
};

export const FULL_CARD = {
  closing_day: 25,
  due_day: 5,
  bills_from: '2026-01-01',
  show_in_calendar: false,
};

export const FULL_CARD_RESPONSE = { ...FULL_CARD, paying_account: null };

export const CARD_ROUTES: AccountRoute[] = [
  ['GET detail', 'get', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['PATCH credit_card', 'patch', (prefix, id) => `${prefix}/accounts/${id}.json`, { credit_card: { show_in_calendar: false } }],
  ['DELETE', 'delete', (prefix, id) => `${prefix}/accounts/${id}.json`],
  ['POST archive', 'post', (prefix, id) => `${prefix}/accounts/${id}/archive.json`],
  ['POST unarchive', 'post', (prefix, id) => `${prefix}/accounts/${id}/unarchive.json`],
  ['GET transactions', 'get', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`],
  ['POST transaction', 'post', (prefix, id) => `${prefix}/accounts/${id}/transactions.json`, {
    date: '2026-01-02',
    amount: '-10.00',
    description: 'Purchase',
  }],
];

/**
 * Builds the credit card request helpers of a spec.
 * @param {() => INestApplication} getApp - The spec's app (read lazily).
 * @param {() => InMemoryBankRepos} getRepos - The spec's in-memory repositories (read lazily).
 * @returns {AccountTypeSpec<CreditCardDetails>} The helpers (`create` makes a "Card" credit card).
 */
export function creditCardSpec(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos): AccountTypeSpec<CreditCardDetails> {
  return accountTypeSpec({
    type: 'credit_card',
    seed: 'Card',
    details: (repos) => repos.creditCardDetails,
    transaction: { amount: '-10.00', description: 'Purchase' },
    getApp,
    getRepos,
  });
}
