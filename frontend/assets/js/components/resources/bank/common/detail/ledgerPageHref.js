import { ledgerFilterParams } from '../../../../../client/bank/ledgerFilterParams.js';
import { contextHash } from '../../../../../utils/context/ownerContext.js';
import { withHashQuery } from '../../../../../utils/routing/hashQuery.js';

/**
 * Build the hash of a ledger page of an account detail page.
 *
 * @description The section base (`'/bank/accounts'` or `'/bank/debts'`) decides which submenu
 * the detail page lives under; the owner context adds the `/orgs/:orgId` prefix.
 * @param {object} context - The owner context.
 * @param {string} base - The section base path, e.g. `'/bank/accounts'`.
 * @param {number|string} accountId - The account id.
 * @param {number} page - The page.
 * @param {{q: string, dateFrom: string, dateTo: string}} [filters] - The ledger filters to keep;
 *   omit them for links to another account.
 * @returns {string} The detail hash, with `?page=N` and the non-blank filters.
 */
export function ledgerPageHref(context, base, accountId, page, filters) {
  const params = { page, ...ledgerFilterParams(filters) };

  return withHashQuery(contextHash(context, `${base}/${accountId}`), params);
}
