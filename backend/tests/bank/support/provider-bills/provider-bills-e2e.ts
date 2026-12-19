import type { INestApplication } from '@nestjs/common';
import { BillPayment } from '../../../../src/bank/entities/bill-payment.entity.js';
import { type Body, uniqueName } from '../bank-e2e.js';
import { ALICE, base, createAccount, send } from '../build-bank-test-app.js';
import type { InMemoryBankRepos } from '../in-memory/in-memory-bank-repos.js';

// Helpers shared by the `provider-bills` e2e specs (`provider-bills`, `provider-bills.update`,
// `provider-bills.not-found`) — docs/agents/specs/split-provider/api/provider-bills.md.

/** The app and repositories of one spec file, read lazily because both are built in `beforeAll`. */
export type ProviderBillsTestApp = () => { app: INestApplication; repos: InMemoryBankRepos };

/**
 * @param {{ body: { error: { code: string } } }} response - An error response.
 * @returns {string} The error code of the response.
 */
export const code = (response: { body: { error: { code: string } } }): string => response.body.error.code;

/**
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {number | string} accountId - The provider account.
 * @param {string} query - An optional query string.
 * @returns {string} The provider-bills collection path of the account.
 */
export const listPath = (orgId: number | null, accountId: number | string, query = ''): string =>
  `${base(orgId)}/accounts/${accountId}/provider-bills.json${query}`;

/**
 * @param {number | null} orgId - The organization, or `null` for Personal.
 * @param {number | string} id - The provider bill.
 * @returns {string} The provider-bill member path.
 */
export const billPath = (orgId: number | null, id: number | string): string => `${base(orgId)}/provider-bills/${id}.json`;

/**
 * @param {string} description - The bill description.
 * @param {Body} fields - Extra or overriding fields.
 * @returns {Body} A recurring provider-bill body.
 */
export const recurring = (description: string, fields: Body = {}): Body => ({ kind: 'recurring', description, due_day: 5, ...fields });

/**
 * @param {string} description - The bill description.
 * @param {Body} fields - Extra or overriding fields.
 * @returns {Body} A one-off provider-bill body.
 */
export const oneOff = (description: string, fields: Body = {}): Body =>
  ({ kind: 'one_off', description, due_date: '2026-03-10', expected_amount: '10.00', ...fields });

/**
 * @param {ProviderBillsTestApp} current - Returns the spec's app and repositories.
 * @returns {object} The provider-bills request helpers, all acting as Alice unless a user is given.
 */
export function providerBillsClient(current: ProviderBillsTestApp) {
  return {
    provider: (orgId: number | null, fields: Body = {}, user = ALICE) =>
      createAccount(current().app, user, orgId, { type: 'provider_expense', name: uniqueName('Provider'), ...fields }),
    regular: (orgId: number | null, fields: Body = {}) =>
      createAccount(current().app, ALICE, orgId, { name: uniqueName('Checking'), ...fields }),
    post: (orgId: number | null, accountId: number | string, body: Body, user = ALICE) =>
      send(current().app, 'post', listPath(orgId, accountId), user, body),
    /** Seeds a payment row straight into the repository. */
    addPayment: (
      sourceAccountId: number, ids: { billId?: number; providerBillId?: number }, status: 'paid' | 'skipped', dueDate = '2026-03-10',
    ) =>
      current().repos.billPayments.save(Object.assign(new BillPayment(), {
        sourceAccountId,
        billId: null,
        providerBillId: null,
        ...ids,
        dueDate,
        status,
        paidOn: status === 'paid' ? dueDate : null,
        amount: status === 'paid' ? 1000n : null,
        payingAccountId: null,
        paymentTransactionId: null,
        withdrawalTransactionId: null,
        chargeTransactionId: null,
      })),
    archive: (orgId: number | null, id: number) =>
      send(current().app, 'post', `${base(orgId)}/accounts/${id}/archive.json`, ALICE).expect(200),
  };
}

export type ProviderBillsClient = ReturnType<typeof providerBillsClient>;
