# Category line on ledger rows

- New `helpers/RowDetailsHelper.jsx`: move `renderCounterparty` and `renderNotes` out of
  `LedgerTableHelper.jsx` and add `renderCategory(transaction, categories)`.
- The line is a muted (`small text-muted text-break`) `Category: <name>` under the description,
  above the counterparty, rendered as text, with `categoryLabel` for the archived suffix.
- Render nothing when there is no `category_id`, `categories` is `null`, or the id is not in the
  list. Look up in the full list (archived included).
- It does not depend on write state, so it also shows on archived accounts and in reconcile mode.

Specs: `LedgerTableHelperSpec.js` (active, archived, none, unknown id, list unavailable).

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/helpers/RowDetailsHelper.jsx` — new.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx`
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelperSpec.js`
