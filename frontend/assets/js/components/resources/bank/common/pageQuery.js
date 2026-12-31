import { ledgerFilterParams } from '../../../../client/bank/ledgerFilterParams.js';
import { hashQuery } from '../../../../utils/routing/hashQuery.js';

const PAGE_PATTERN = /^[1-9][0-9]*$/;

/**
 * Read the ledger page from the hash query.
 *
 * @param {string} hash - The raw hash value, e.g. `#/bank/accounts/12?page=3`.
 * @returns {number} The page; 1 when missing or invalid.
 */
export function pageFromHash(hash) {
  const raw = hashQuery(hash).get('page');

  if (!raw || !PAGE_PATTERN.test(raw)) {
    return 1;
  }

  const page = Number(raw);

  return Number.isSafeInteger(page) ? page : 1;
}

/**
 * Read the ledger filters from the hash query.
 *
 * @param {string} hash - The raw hash value, e.g. `#/bank/accounts/12?q=rent`.
 * @returns {{q: string, dateFrom: string, dateTo: string}} The filters; `''` when absent. `q` is
 *   trimmed; the dates are passed through for the backend to validate.
 */
export function filtersFromHash(hash) {
  const query = hashQuery(hash);

  return {
    q: (query.get('q') ?? '').trim(),
    dateFrom: query.get('date_from') ?? '',
    dateTo: query.get('date_to') ?? '',
  };
}

/**
 * Tell whether any ledger filter is set.
 *
 * @param {{q: string, dateFrom: string, dateTo: string}} [filters] - The ledger filters.
 * @returns {boolean} `true` when at least one value is not blank.
 */
export function hasActiveFilters(filters) {
  return Object.keys(ledgerFilterParams(filters)).length > 0;
}
