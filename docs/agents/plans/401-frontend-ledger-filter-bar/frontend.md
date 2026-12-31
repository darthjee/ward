## Overview

A compact filter bar on the shared account detail page (Regular, Debt, Investment and
Provider-Expense, Personal and organization). The hash query is the source of truth for `page`,
`q`, `date_from` and `date_to`. Text is debounced by 300 ms, dates apply immediately, and every
filter change goes to page 1. All paths below are relative to the repository root.

## Context

- The backend contract (#400) is merged: all three parameters are optional, `q` is trimmed and at
  most 255 code points, unknown or repeated parameters, malformed or empty dates and reversed
  ranges answer `400`. `total_count` / `total_pages` count matching rows only; `balance` and the
  `opening` row stay account-wide.
- `useAccountDetail` reads the account id on mount and `pageFromHash(currentHash())` on every
  render. A `hashchange` makes `AppController` set a new route object, which re-renders the page
  in place (no remount).
- `useAccountLedger` -> `buildBankAccountLoadEffect` -> `BankAccountLoader.load` ->
  `BankClient.listTransactions(context, accountId, page)`.
- `ledgerPageHref` builds the pagination links, the "Go to page 1" link, the redirect after a
  create on another page, and the transfer counterpart link.
- `AccountDetailHelper` is the only render path of the four detail pages, so there is no
  per-type work.

### Where the issue does not match the code

1. **Delete button would appear on accounts with transactions.** `AccountDetailHelper` derives
   `hasTransactions` from `ledger.pagination.total_count`, which is now filtered. An empty
   filtered result would offer Delete (the backend still answers `409`). While any filter is
   active, treat the account as having transactions.
2. **A `400` on first load would hide the filter bar.** `renderBody` returns `null` when there is
   `loadError` and no data (a reload or bookmark of a reversed range). The bar must also render in
   that case, so the values can be corrected.
3. **No Retry/Dismiss on a `400`.** `BankErrorAlert` shows a `validation` error as a plain alert;
   only `transient` errors get Retry, and `loadError` is never dismissible. Keep the existing
   pattern (the issue also says to reuse it); do not change the alert.
4. **Previous rows stay on screen during and after a failed filter reload.** `useAccountLedger`
   keeps `data` until a new success, and "Loading..." only shows before the first one. This is the
   existing pagination behavior; keep it.
5. **Empty filtered result.** The server returns the opening row on page 1 when nothing matches,
   so the table shows the opening row alone, not "No transactions on this page". No change.
6. **`ledgerPageHref` is also used for the transfer counterpart link** (`transferRow.js`), which
   points to another account and must not carry filters.
7. **The account id is captured on mount** and `AppHelper` keys pages by context only, so a
   same-section link to another account (transfer counterpart) re-renders without remounting.
   This looks pre-existing and independent of this issue; verify it manually and report it
   separately rather than fixing it here. The filter bar must still resync from the hash.

## Steps

1. [Filter params, client and links](frontend/01-filter-params-and-client.md)
2. [Load and detail wiring](frontend/02-load-and-detail-wiring.md)
3. [Filter bar UI](frontend/03-filter-bar-ui.md)
4. [Documentation](frontend/04-documentation.md)

## CI Checks

CircleCI (`.circleci/config.yml`) runs two frontend jobs: `jasmine` (`npm run coverage` in
`frontend/`) and `frontend-checks` (`npm run lint`). Locally, from the repository root:

- `docker-compose run --rm ward_fe yarn test`
- `docker-compose run --rm ward_fe yarn coverage`
- `docker-compose run --rm ward_fe yarn lint`
- `docker-compose run --rm ward_fe yarn build`

## Notes

- `frontend/specs/assets/js/client/api/ApiClient/ApiClientConcurrentRefreshSpec.js` is untracked
  and not part of this work. Do not edit, stage or delete it. The test run picks it up, so a
  failure there is not caused by this change.
- Each applied filter adds a browser history entry (hash navigation), so Back steps through
  filter states. This follows the issue's "browser navigation" requirement.
- Filter changes do not reset the inline form and do not ask to discard it (unlike pagination).
  A row being edited may drop out of the results; the form stays in edit mode and can be saved.
- In reconcile mode, "Tick all on page" acts on the filtered rows only. The mode itself survives a
  filter change. No change planned.
- `guardAccountType` redirects a wrong-type deep link without the query, so filters are dropped on
  that redirect. Acceptable.
