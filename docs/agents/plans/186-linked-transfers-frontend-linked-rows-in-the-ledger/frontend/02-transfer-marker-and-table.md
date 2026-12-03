# TransferMarker and ledger table wiring
Add `C/transfers/TransferMarker.jsx`, props `{ transaction, context }`:
- It returns `null` when the row is not linked.
- Otherwise it renders `<span className="badge text-bg-light ms-2">`:
  - the content is "⇄ <account_name>", wrapped in `<a href={counterpartHref(...)}>` when an href exists, and plain text when the type is unknown or missing;
  - when `account_archived` is set, a muted ` (archived)` suffix follows (`text-muted`).
- The marker renders in reconcile mode and on archived (read-only) accounts too, and the link stays active.

Changes in `C/detail/helpers/LedgerTableHelper.jsx`:
- `renderRow`: render `<TransferMarker transaction={transaction} context={state.context}/>` after `<ClearedMarker>` and before `<UnreconciledWarningBadge>`.
- `renderDelete`: also return `null` when `isPairLocked(transaction)`. This covers the counterpart being cleared or archived, on top of `isCleared`.

In `C/detail/helpers/AccountDetailHelper.jsx`'s `renderLoaded`, pass `context: state.context` into the table state.

Specs:
- `TransferMarkerSpec`: link per counterpart type, unknown/missing type renders no link, "(archived)", unlinked row and missing `transfer` render nothing.
- `LedgerTableHelperSpec`: the marker appears in order between the cleared and unreconciled badges. Delete is hidden when the counterpart is cleared or archived. Unlinked rows are unchanged (regression), including rows without a `transfer` key.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/TransferMarker.jsx` — new
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx` — render the marker and add the pair-lock Delete hiding
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx` — thread `context` into the table state
- `frontend/specs/assets/js/components/resources/bank/common/transfers/TransferMarkerSpec.js` — new
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelperSpec.js` — linked-row cases
