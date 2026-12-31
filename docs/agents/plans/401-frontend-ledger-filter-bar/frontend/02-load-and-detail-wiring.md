# Load and detail wiring

Carry the filters from the hash into the load, the links and the write reloads.

- `useAccountDetail`: `const filters = filtersFromHash(currentHash())`; pass it to
  `useAccountLedger`, add it to `state.filters`, and add an `onFiltersChange(filters)` handler
  that navigates to `ledgerPageHref(context, base, accountId, 1, filters)`.
- `goToFirstPage` (create on a page other than 1) must pass the current filters. Add the three
  filter strings to the `useMemo` dependencies of `ledgerController`, or it keeps stale ones.
- Edit, delete, unlink, link, transfer and reconcile reloads go through `reload`, which already
  re-reads the hash filters. No controller changes are needed.
- `useAccountLedger`: depend on the three strings, not the object (a new object every render
  would loop the effect).
- `buildBankAccountLoadEffect` / `BankAccountLoader.load`: add `filters` as the last, optional
  argument, and keep the client call with three arguments when it is absent or update the existing
  `toHaveBeenCalledWith` assertions. `useAccountEditPage` and `TransferLinkController` stay
  unfiltered.
- `useLedgerCategories` refetches with every ledger load: also key its effect on the filters so
  that stays true.

Specs: loader passes the filters; `state.filters` read under Personal and organization hashes;
filter change builds a page-1 hash; after create, edit and delete the filters are kept; 400, 404,
network and 5xx outcomes on a filtered load.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js`
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountLedger.js`
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useLedgerCategories.js`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/BankAccountLoader.js`
- Matching specs under `frontend/specs/assets/js/components/resources/bank/common/detail/`
  (`hooks/`, `controllers/`)
