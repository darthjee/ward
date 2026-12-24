# Form fields controller

Add `counterparty` to the controller that builds and validates ledger form values
(`ledgerFormFields.js`), mirroring `notes` exactly.

- `emptyLedgerValues` (lines 16-20) — add `counterparty: ''` to the returned object, alongside
  `notes: ''`.
- `valuesFromTransaction` (lines 29-39) — add `counterparty: transaction.counterparty ?? ''`,
  alongside `notes: transaction.notes ?? ''`.
- Add a `counterpartyValue(counterparty, editing)` helper directly below `notesValue`
  (lines 74-90), with the same behavior: trim via `String(x ?? '').trim()`; a non-blank trimmed
  value is returned as-is; a blank value returns `null` when `editing`, `undefined` when
  creating.
- `validateLedgerValues` (lines 104-124) currently builds `body` with `date`/`amount`/
  `description`, computes `notes` via `notesValue`, and merges it into `body` only when not
  `undefined`. Add a second, independent computation via `counterpartyValue` and merge it the
  same way, as a second guarded spread (not nested inside the first) to keep complexity/nesting
  within the project's lint limits, e.g.:

  ```js
  const notes = notesValue(values.notes, editing);
  const counterparty = counterpartyValue(values.counterparty, editing);
  let result = body;
  if (notes !== undefined) result = { ...result, notes };
  if (counterparty !== undefined) result = { ...result, counterparty };
  ```

  (Exact naming/style is the implementer's judgment, as long as each field's merge is
  independently guarded — no client-side length check, same as `notes` today; the 255-char
  bound surfaces through the backend's 400 via `BankErrorAlert`.)

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFields.js`
  — `emptyLedgerValues`, `valuesFromTransaction`, new `counterpartyValue`, `validateLedgerValues`.
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFieldsSpec.js`
  — extend the `VALUES` fixture and the `'starts empty...'`/`valuesFromTransaction` tests with
  `counterparty`; add three `validateLedgerValues` cases mirroring the existing `notes` ones
  (sends trimmed counterparty when present / omits blank counterparty on create / clears blank
  counterparty on edit).
