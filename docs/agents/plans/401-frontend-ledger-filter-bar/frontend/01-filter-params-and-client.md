# Filter params, client and links

Add one pure mapping between the filter object `{ q, dateFrom, dateTo }` and the query
parameters `q`, `date_from`, `date_to`, shared by the API client and the hash links.

- New `client/bank/ledgerFilterParams.js`: returns only the non-blank parameters (`q` trimmed,
  dates verbatim).
- `BankClient.listTransactions(context, accountId, page = 1, filters)`: build the query with
  `URLSearchParams`, `page` first, so the URL without filters is unchanged
  (`...transactions.json?page=N`).
- New reader next to `pageFromHash`: `filtersFromHash(hash)` returning
  `{ q, dateFrom, dateTo }` as strings (`''` when absent, `q` trimmed), and
  `hasActiveFilters(filters)`. Malformed dates are passed through for the backend to reject.
- `ledgerPageHref(context, base, accountId, page, filters)`: optional fifth argument, appended
  through `withHashQuery`. `?page=N` stays as today. `transferRow.js` keeps calling it without
  filters.

Specs: encoding of spaces, `%`, `_`, `&` and `#`; blank and whitespace values omitted; Personal
and organization paths; hash round trip; `hrefs` with and without filters.

## Files to Change

- `frontend/assets/js/client/bank/ledgerFilterParams.js` (new)
- `frontend/assets/js/client/bank/BankClient.js`
- `frontend/assets/js/components/resources/bank/common/pageQuery.js`
- `frontend/assets/js/components/resources/bank/common/detail/ledgerPageHref.js`
- `frontend/specs/assets/js/client/bank/ledgerFilterParamsSpec.js` (new)
- `frontend/specs/assets/js/client/bank/BankClient/BankClientSpec.js`
- `frontend/specs/assets/js/components/resources/bank/common/pageQuerySpec.js`
- `frontend/specs/assets/js/components/resources/bank/common/detail/ledgerPageHrefSpec.js`
