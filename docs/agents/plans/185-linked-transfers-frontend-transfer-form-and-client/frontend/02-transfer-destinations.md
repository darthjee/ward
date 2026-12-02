# Destination list (pure filter + loader hook)

**`controllers/transferDestinations.js`** (pure):

- `eligibleDestinations(accounts, source)` keeps accounts that meet all of these:
  - `currency === source.currency`;
  - no `archived_at`;
  - `id !== source.id`;
  - `type !== 'provider_expense'`.
- `groupDestinations(accounts)` returns an ordered array of groups `[{ type: 'regular', label: 'Accounts', accounts }, { type: 'debt', label: 'Debts', ... }, { type: 'investment', label: 'Investments', ... }]`. Each group's accounts are sorted by name, and empty groups are dropped.
- Export a `DESTINATION_GROUPS` constant (type → label), plus `findDestination(groups, id)` for the debt hint and the placeholder.

**`hooks/useTransferDestinations.js`**, modelled on `usePayingAccounts.js` plus `runLoad.js`:

- Export a testable builder `buildTransferDestinationsLoad(context, source, setState, client = BankClient)`. It runs one `runLoad` over `Promise.all` of three `client.listAccounts(context, { type, archived: false })` calls (`regular`, `debt`, `investment`, with `archived: false` passed explicitly), then `setState({ groups: groupDestinations(eligibleDestinations(flat, source)), loading: false, error: null })`. It keeps the `isActive` guard so that late answers are dropped.
- On error, `setState({ groups: null, loading: false, error: { ...classified, retry } })`, where `retry` re-runs the load. `sessionExpired` stays silent, as in `runLoad`.
- The hook `useTransferDestinations(context, source)` returns `{ state: { groups, loading, error }, load }`. Nothing loads on mount. `load()` is called by the form's open handler (step 04) and on `ACCOUNT_NOT_FOUND` (step 03). Every call reloads.
- Expose `isEmpty(state)`, which is true when loaded with no groups. The form uses it for "No other active account in `<currency>`." and to disable Submit.

Specs (`frontend/specs/assets/js/components/resources/bank/common/transfers/...`):

- `controllers/transferDestinationsSpec.js`: same currency only, active only, excludes the source and `provider_expense`, sorting by name, grouping order and labels, empty groups dropped.
- `hooks/useTransferDestinationsSpec.js`:
  - the three `listAccounts` calls with the exact params, using a fake client with `jasmine.createSpy().and.resolveTo` and `flushMicrotasks`;
  - nothing is called until `load()`;
  - the load error sets `error.retry`, and `retry` re-calls the client;
  - an empty result is reported by `isEmpty`;
  - a late answer after cleanup is dropped.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferDestinations.js` — new pure module.
- `frontend/assets/js/components/resources/bank/common/transfers/hooks/useTransferDestinations.js` — new hook plus the exported load builder.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/transferDestinationsSpec.js` — new spec.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/hooks/useTransferDestinationsSpec.js` — new spec.
