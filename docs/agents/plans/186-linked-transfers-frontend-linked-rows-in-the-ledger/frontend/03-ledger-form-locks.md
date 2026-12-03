# Ledger form locks and hints
Change `C/detail/helpers/LedgerFormHelper.jsx`. `form.editing` is the full row, so `form.editing.transfer` is available. The existing `locked` flag (this row is cleared, so date, amount and toggle are read-only, with `CLEARED_HINT`) is unchanged.

Add the following derived values:
- `linked = isLinked(form.editing)`.
- `amountLocked = locked || (linked && isCounterpartLocked(form.editing))`.

Apply them as follows:
- **Date**: read-only only when `locked`. The date stays editable on a row that is pair-locked only because of its counterpart.
- **In / Out toggle**: `renderDirection(..., locked || linked)`, so it is always disabled on a linked row.
- **Amount**: `readOnly: amountLocked`. The hint is chosen in this order:
  1. when `locked`, `CLEARED_HINT`;
  2. else, when the counterpart is locked, `counterpartLockHint(row)`;
  3. else, when linked, `counterpartAmountHint(row)` ("Also updates <counterpart>.");
  4. otherwise, `null`.
- **Description and notes**: unchanged.

Specs, in `LedgerFormHelperSpec`:
- the toggle is disabled on a linked row;
- the "Also updates" hint;
- the amount is read-only with the cleared or archived hint when the counterpart is cleared or archived;
- the date stays editable when the counterpart is cleared;
- a row that is itself cleared still uses `CLEARED_HINT`;
- unlinked rows are unchanged, and a missing `transfer` is handled.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx` — linked-row locks and hints
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelperSpec.js` — new cases
