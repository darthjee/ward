# Transfer error handling on edit and delete
Map the transfer error codes to counterpart-aware messages, keeping today's placement and reload behaviour. Today, an edit 409 goes to the page alert and triggers `reload()`; only a 400 `validation` error goes to the form alert.

Changes:
- `C/detail/controllers/LedgerFormController.js`, in `handleError`: after `classifyError`, pass the result through `transferErrorFor(classified, form.editing)`. Make the editing row available to `handleError`, for example by passing it from `submit`. Then:
  - a 409 `TRANSFER_COUNTERPART_CLEARED` or `ACCOUNT_ARCHIVED` shows the page alert with the transfer message and reloads the ledger, so the stale `cleared` or archived state refreshes and the locks apply;
  - a 400 sign-flip stays a form-level error, with the "direction cannot be changed" message;
  - a 404 keeps the existing behaviour: no message, ledger reload.
- `C/detail/controllers/BankAccountDetailController.js`, in `handleError(error, retry, { transaction })`: when `transaction` is the row being deleted, apply `transferErrorFor(classified, transaction)` before `setError` and reload. Pass the row instead of `true` from `deleteTransaction`, or add it alongside the flag. A 404 on a transaction delete keeps reloading, as it does today.
- After a successful save, nothing changes: only the current account and its ledger reload.

Specs:
- `LedgerFormControllerSpec`: on a linked row, a 409 `TRANSFER_COUNTERPART_CLEARED` sets the page error with the counterpart message and calls `reload`. A 409 `ACCOUNT_ARCHIVED` shows the archived message. A 404 reloads. An unlinked row keeps the server message.
- `BankAccountDetailControllerSpec`: on a linked-row delete, a 409 shows the counterpart message and reloads, and a 404 reloads.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/controllers/LedgerFormController.js` — map transfer errors
- `frontend/assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailController.js` — map transfer errors on delete
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/LedgerFormControllerSpec.js` — new cases
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailControllerSpec.js` — new cases
