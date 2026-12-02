# TransferFormController (validation, payload, errors)

Add `controllers/TransferFormController.js`, modelled on `UpdateValueController.js` (state shape) and `BillFormController.js` (error placement):

- `initialTransferForm(today = localToday())` returns `{ open: false, values: { destination_account_id: '', amount: '', date: today, description: '', notes: '' }, errors: {}, pending: false, error: null }`.
- `validateTransfer(values, account, now)` is pure and returns `{ errors, body }`:
  - destination required: "Choose a destination account";
  - amount through `parseAmount(values.amount, { currency: account.currency, allowNegative: false, allowZero: false })`;
  - date required and not in the future (`isAfterLocalToday`), with the same messages as the ledger: "Date is required" / "Date cannot be in the future";
  - description at most 255 characters **after trimming** (`DESCRIPTION_MAX_LENGTH` from `ledgerFormFields.js`). The trim is only used for this length check;
  - `destination_account_id` sent as a number;
  - `body` is `{ destination_account_id, amount, date, description: values.description, notes: values.notes }`, with `description` / `notes` passed **as typed** (untrimmed, possibly blank). `TransfersClient` is the single owner of trimming and blank-dropping (step 01), so the controller never transforms them;
  - `body` is `null` when there are errors.
- `ERROR_PLACEMENTS`, a `Map` of code → `{ field?, message(account), clearValue? }`:
  - `TRANSFER_SAME_ACCOUNT` → field `destination_account_id`, "Choose a different account";
  - `ACCOUNT_NOT_FOUND` → field `destination_account_id`, "Account not available". It also **clears the chosen destination**: `update({ values: { ...values, destination_account_id: '' }, errors: { destination_account_id: … } })`, then `reloadDestinations()`. The destination is cleared unconditionally (rather than only when missing from the reloaded list): the backend just said it is not usable, and the reload is async, so checking membership would need a second step after the load for no gain. The user then re-picks from the fresh list; the field error stays visible until they change the select (`onTransferChange` clears it, step 04);
  - `CURRENCY_MISMATCH` → field `destination_account_id`, `` `The destination must use ${account.currency}` ``;
  - `ACCOUNT_ARCHIVED` (409) → form alert "This account is archived", and the page `reload()`. See the note below on what the user actually sees.
- **What the user sees on 409 `ACCOUNT_ARCHIVED`.** The page `reload()` refetches the account, which now has `archived_at`, so `canTransfer` turns false (step 05) and the `TransferForm` unmounts: its alert is **not** visible after a successful reload. That is accepted and deliberate. The message survives through the page itself: `AccountHeaderHelper` renders `ARCHIVED_BANNER` ("This account is archived: it is read-only. …") on an archived account, and the ledger form and Transfer row are gone, which is the same state as opening an archived account. The controller still sets the form alert, because it is what the user sees if the reload itself fails (`useAccountLedger` keeps the previous `data` on a load error, so the page and the form stay mounted). No page-level alert plumbing is added for this case.
- The class `TransferFormController({ context, account, update, reload, reloadDestinations, client = BankClient })`. `submit(values)`:
  1. Validate. If there are errors, `update({ errors })` and return.
  2. `update({ errors: {}, error: null, pending: true })`, then `client.createTransfer(context, account.id, body)`.
  3. If the call resolves `undefined` (expired session), set `pending: false` only.
  4. Otherwise `update(initialTransferForm())`, which closes and resets the form, then `reload()`.
- `handleError` order:
  1. `classifyError`, then `pending: false`.
  2. sessionExpired → return.
  3. Placement by code (field error or alert plus the side effect). `submit` passes its `values` to `handleError(error, values)` so that `ACCOUNT_NOT_FOUND` can clear the destination while keeping the rest.
  4. 400 `validation` → form alert with the server messages, keeping the values (see the main Notes: there is no per-field info on `ApiError`).
  5. `transient` → `error: { ...classified, retry }`.
  6. Anything else (403 etc.) → `error: classified`, shown by `BankErrorAlert`.

Spec `controllers/TransferFormControllerSpec.js`:

- the validation cases;
- the exact payload passed to `createTransfer`, with `description` / `notes` passed through untrimmed (`'  Rent  '` and `'   '` reach the client as typed);
- a description of 255 characters plus surrounding spaces passes, and 256 non-space characters fail;
- the pending flag;
- each error code's placement and message, including the currency in `CURRENCY_MISMATCH`;
- on `ACCOUNT_NOT_FOUND`, `values.destination_account_id` is reset to `''` (the other values are kept), the field error is set, and `reloadDestinations` is called;
- `reload` called on `ACCOUNT_ARCHIVED` (with the form alert set) and after a 201, with the form reset and closed;
- sessionExpired is silent;
- transient sets retry;
- 403 reaches the alert.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/TransferFormController.js` — new controller plus the pure helpers.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/TransferFormControllerSpec.js` — new spec.
