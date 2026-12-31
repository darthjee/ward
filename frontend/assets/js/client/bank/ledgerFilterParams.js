const PARAMS = new Map([
  ['q', 'q'],
  ['date_from', 'dateFrom'],
  ['date_to', 'dateTo'],
]);

/**
 * Map a ledger filter object to its query parameters.
 *
 * @description Shared by the API client and the hash links. Blank values are left out, `q` is
 * trimmed and the dates are passed verbatim (the backend validates them).
 * @param {{q: string, dateFrom: string, dateTo: string}} [filters] - The ledger filters.
 * @returns {object} The non-blank `q`, `date_from` and `date_to` parameters.
 */
export function ledgerFilterParams(filters = {}) {
  const params = {};

  PARAMS.forEach((key, name) => {
    const value = String(filters[key] ?? '');
    const trimmed = value.trim();

    if (trimmed) {
      params[name] = name === 'q' ? trimmed : value;
    }
  });

  return params;
}
