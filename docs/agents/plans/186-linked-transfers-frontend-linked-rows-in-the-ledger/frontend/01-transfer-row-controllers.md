# Transfer row controllers and error messages
Add the pure helpers that every later step uses, with unit specs.

`C/transfers/controllers/transferRow.js` exports:
- `transferOf(row)`: returns `row?.transfer ?? null`, so a missing field behaves like `null`.
- `isLinked(row)`: returns `transferOf(row) !== null`.
- `counterpartOf(row)`: returns `transferOf(row)?.counterpart ?? null`.
- `isCounterpartLocked(row)`: true when the row is linked and its counterpart is `cleared` or `account_archived`.
- `isPairLocked(row)`: returns `isCleared(row) || isCounterpartLocked(row)`. `isCleared` comes from `C/reconciliation/controllers/eligibility.js`.
- `counterpartHref(row, context)`: looks up `SECTION_BY_TYPE.get(counterpart.account_type)`. It returns `undefined` when the type is unknown or missing. Otherwise it returns `ledgerPageHref(context, base, counterpart.account_id, 1)`.
- `counterpartLockHint(row)`: returns "Locked — the other side, in <name>, is cleared." when the counterpart is cleared, or "Locked — the other side, in <name>, is archived." when it is archived. Cleared takes precedence. Returns `null` when neither applies.
- `counterpartAmountHint(row)`: returns "Also updates <name>."

`C/transfers/controllers/transferErrors.js` follows the `reconciliationErrors.js` pattern, but each message is a function of the counterpart name:
- `TRANSFER_MESSAGES` Map:
  - `TRANSFER_COUNTERPART_CLEARED` → "The other side, in <counterpart>, is cleared — undo its statement first."
  - `ACCOUNT_ARCHIVED` → "The other side, in <counterpart>, is archived."
- `SIGN_FLIP_MESSAGE` = "A transfer's direction cannot be changed."
- `transferErrorFor(classified, row)`:
  - returns `classified` unchanged when the row is unlinked;
  - otherwise replaces `message` for mapped codes;
  - for a 400 `validation` error on a linked row whose code or details point at the amount sign or direction, uses `SIGN_FLIP_MESSAGE`. Match on the code #184 returns (check the backend spec or DTO). If no distinct code exists, apply this as a fallback only.

Specs:
- `isPairLocked` for each cause: row cleared, counterpart cleared, counterpart archived, none, and unlinked.
- A missing `transfer` behaves as `null`.
- `counterpartHref` for each of the four account types, and for an unknown or missing type (returns `undefined`).
- Hint texts.
- The error map with linked and unlinked rows.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferRow.js` — new
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferErrors.js` — new
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/transferRowSpec.js` — new
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/transferErrorsSpec.js` — new
