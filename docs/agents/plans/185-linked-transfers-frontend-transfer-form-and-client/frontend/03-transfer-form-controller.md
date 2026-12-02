# TransferFormController (validation, payload, errors)

Add `controllers/TransferFormController.js`, modelled on `UpdateValueController.js` (state shape) and `BillFormController.js` (error placement):

- `initialTransferForm(today = localToday())` returns `{ open: false, values: { destination_account_id: '', amount: '', date: today, description: '', notes: '' }, errors: {}, pending: false, error: null }`.
- `validateTransfer(values, account, now)` is pure and returns `{ errors, body }`:
  - destination required: "Choose a destination account";
  - amount through `parseAmount(values.amount, { currency: account.currency, allowNegative: false, allowZero: false })`;
  - date required and not in the future (`isAfterLocalToday`), with the same messages as the ledger: "Date is required" / "Date cannot be in the future";
  - description trimmed and at most 255 characters (`DESCRIPTION_MAX_LENGTH` from `ledgerFormFields.js`);
  - `destination_account_id` sent as a number;
  - `body` is `null` when there are errors.
- `ERROR_PLACEMENTS`, a `Map` of code → `{ field?, message(account) }`:
  - `TRANSFER_SAME_ACCOUNT` → field `destination_account_id`, "Choose a different account";
  - `ACCOUNT_NOT_FOUND` → field `destination_account_id`, "Account not available", and `reloadDestinations()`;
  - `CURRENCY_MISMATCH` → field `destination_account_id`, `` `The destination must use ${account.currency}` ``;
  - `ACCOUNT_ARCHIVED` (409) → form alert "This account is archived", and the page `reload()`.
- The class `TransferFormController({ context, account, update, reload, reloadDestinations, client = BankClient })`. `submit(values)`:
  1. Validate. If there are errors, `update({ errors })` and return.
  2. `update({ errors: {}, error: null, pending: true })`, then `client.createTransfer(context, account.id, body)`.
  3. If the call resolves `undefined` (expired session), set `pending: false` only.
  4. Otherwise `update(initialTransferForm())`, which closes and resets the form, then `reload()`.
- `handleError` order:
  1. `classifyError`, then `pending: false`.
  2. sessionExpired → return.
  3. Placement by code (field error or alert plus the side effect).
  4. 400 `validation` → form alert with the server messages, keeping the values (see the main Notes: there is no per-field info on `ApiError`).
  5. `transient` → `error: { ...classified, retry }`.
  6. Anything else (403 etc.) → `error: classified`, shown by `BankErrorAlert`.

Spec `controllers/TransferFormControllerSpec.js`:

- the validation cases;
- the exact payload passed to `createTransfer`;
- the pending flag;
- each error code's placement and message, including the currency in `CURRENCY_MISMATCH`;
- `reloadDestinations` called on `ACCOUNT_NOT_FOUND`;
- `reload` called on `ACCOUNT_ARCHIVED` and after a 201, with the form reset and closed;
- sessionExpired is silent;
- transient sets retry;
- 403 reaches the alert.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/TransferFormController.js` — new controller plus the pure helpers.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/TransferFormControllerSpec.js` — new spec.
