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

- Export a testable builder `buildTransferDestinationsLoad({ context, source, setState, requests, client = BankClient })`. It returns a `load()` function. Each `load()` call:
  1. takes a ticket, `const ticket = ++requests.current`, and calls `setState((prev) => ({ ...prev, loading: true, error: null }))`;
  2. runs one `runLoad` over `Promise.all` of three `client.listAccounts(context, { type, archived: false })` calls (`regular`, `debt`, `investment`, with `archived: false` passed explicitly), passing `isActive = () => ticket === requests.current` as `runLoad`'s third argument;
  3. on success, `setState({ groups: groupDestinations(eligibleDestinations(flat, source)), loading: false, error: null })`.
- **Request-sequence guard, not an effect cleanup.** The load is triggered from a click (the open handler, or the `ACCOUNT_NOT_FOUND` handler), never from a `useEffect`, so there is no cleanup to flip an `active` flag. Instead, `requests` is a `{ current: 0 }` counter (a `useRef(0)` in the hook, a plain object in specs). Only the latest `load()` may write state: an older response that settles after a newer `load()` started is ignored, whether it resolves or rejects. This covers a quick close / re-open and an `ACCOUNT_NOT_FOUND` reload racing the open load.
- On error, `setState({ groups: null, loading: false, error: { ...classified, retry: load } })`, where `retry` re-runs the load (taking a new ticket). `sessionExpired` stays silent, as in `runLoad`.
- The hook `useTransferDestinations(context, source)` holds `useState({ groups: null, loading: false, error: null })` and `requests = useRef(0)`, and builds `load` with `useMemo` / `useCallback` over the builder. It returns `{ state: { groups, loading, error }, load, dismiss }`, where `dismiss()` is `setState((prev) => ({ ...prev, error: null }))` (used by the form alert, step 04). Nothing loads on mount. `load()` is called by the form's open handler (step 04) and on `ACCOUNT_NOT_FOUND` (step 03). Every call reloads.
- `groups === null` means "not loaded yet" (before the first load, or after a failed one). The form uses that to keep Submit disabled (step 04).
- Expose `isEmpty(state)`, which is true when loaded (`groups` is an array) with no groups. It is false while `groups` is `null`. The form uses it for "No other active account in `<currency>`." and to disable Submit.

Specs (`frontend/specs/assets/js/components/resources/bank/common/transfers/...`):

- `controllers/transferDestinationsSpec.js`: same currency only, active only, excludes the source and `provider_expense`, sorting by name, grouping order and labels, empty groups dropped.
- `hooks/useTransferDestinationsSpec.js`:
  - the three `listAccounts` calls with the exact params, using a fake client with `jasmine.createSpy().and.resolveTo` and `flushMicrotasks`;
  - nothing is called until `load()`;
  - `load()` sets `loading: true` and clears a previous `error` before the calls settle;
  - the load error sets `error.retry`, and `retry` re-calls the client;
  - an empty result is reported by `isEmpty`;
  - **an older response is ignored**: start load A and then load B with deferred client promises, settle B and then A, and expect the final `setState` to carry B's groups only (A's success writes nothing). Do the same with A rejecting after B resolved: no error is written;
  - `isEmpty` is false while `groups` is `null` (not loaded yet).

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferDestinations.js` — new pure module.
- `frontend/assets/js/components/resources/bank/common/transfers/hooks/useTransferDestinations.js` — new hook plus the exported load builder.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/transferDestinationsSpec.js` — new spec.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/hooks/useTransferDestinationsSpec.js` — new spec.
