# Frontend Plan: Linked transfers: bill payments as linked operations

Main plan: [plan.md](plan.md)

## Shared contracts

**Relied on**:

- A **linked bill-payment row**: `transaction.payment_generated === true && transaction.transfer
  != null`.
  - `transfer` is #183's field, rendered by #186's ⇄ marker.
- On `DELETE …/transactions/:id.json`, a 409 response with `code: "BILL_PAYMENT_TRANSACTION"`
  (message "Undo the payment from the bill instead").

**Produced**: nothing for other agents.

## Context

All paths are under `frontend/assets/js/components/resources/bank/common/`.

- **Transfer helpers** (#186 / #181), in `transfers/`:
  - `controllers/transferRow.js`: `transferOf`, `isLinked`, `counterpartOf`, `isPairLocked`.
  - `TransferMarker.jsx`: the ⇄ marker. It keys on `transfer` alone, so it already shows on bill
    pairs once the backend links them.
  - `controllers/linkCandidates.js`: `canUnlinkRow` already excludes `payment_generated` rows, so
    Unlink is never offered on a bill pair.
  - `controllers/transferErrors.js`: `TRANSFER_MESSAGES`, a `Map` from code to a message builder
    taking the counterpart account name, applied by `transferErrorFor(classified, row)` on linked
    rows.
- **Ledger rows**: `detail/helpers/LedgerTableHelper.jsx`.
  - `renderEdit` hides Edit when `payment_generated && !canEditPaymentTransactions`. That is the
    admin gate, and it stays as is.
  - `renderDelete` hides Delete when `!canDelete || isPairLocked(transaction)`.
- **Delete and edit errors**: `BankAccountDetailController.handleError` and
  `LedgerFormController.handleError` both run `transferErrorFor(classifyError(error), row)`.
- **Amount hint**: "also updates `<counterpart>`" comes from #186 (`LedgerFormHelper`). It keys on
  `transfer`, so it applies to bill pairs (admin only, since Edit is hidden for `user`).

## Implementation Steps

### Step 1 — Delete lock and Undo hint on bill-pair rows

1. Add a predicate `isBillPaymentPair(row)` to `transfers/controllers/transferRow.js`, returning
   `Boolean(row?.payment_generated) && isLinked(row)`.
2. Add a hint component `transfers/BillPaymentUndoHint.jsx`, next to `TransferMarker.jsx`.
   - It renders the text "Undo the payment from the bill" for bill-pair rows.
   - It returns null otherwise.
3. In `LedgerTableHelper.renderDelete`:
   - keep the `!canDelete` short-circuit first, so a `user` sees neither Delete nor the hint;
   - then, when `isBillPaymentPair(transaction)`, render the hint instead of the Delete button.
     Do this **before** the `isPairLocked` check: undo is the only way out for a bill pair even
     when it is locked, and the hint explains why there is no Delete;
   - otherwise keep the `isPairLocked` short-circuit.
4. Rows in an archived account (`readOnly`) show no writes, as today.
5. The charge row (`payment_generated` without `transfer`) and manual-transfer rows keep their
   current Delete behaviour.

**Specs**:

- `LedgerTableHelperSpec.js`: extend the `ROWS` fixture with:
  - a bill-pair row (also one with a cleared counterpart);
  - a charge row;
  - a manual-transfer row.

  Then assert:
  - Delete is hidden and the hint is shown on the bill pair, locked or not;
  - neither is shown without `canDelete`;
  - Delete is present on the charge and on the unlocked manual transfer;
  - Edit gating is unchanged;
  - no Unlink on the bill pair (regression).
- `transferRowSpec.js`: `isBillPaymentPair`.
- `BillPaymentUndoHintSpec.js` (new): the hint component.

### Step 2 — Map `BILL_PAYMENT_TRANSACTION` to the Undo message

Map the new error code to a fixed message, so a race (for example a stale page) still shows the
right text.

- Add `['BILL_PAYMENT_TRANSACTION', () => 'Undo the payment from the bill instead.']` to
  `TRANSFER_MESSAGES` in `transfers/controllers/transferErrors.js`. The builder ignores the
  counterpart name.
- Both detail controllers already apply `transferErrorFor`, so no controller change is needed.
  PATCH never returns this code, which is harmless.
- Unknown codes, and errors on unlinked rows, still fall back to the server message (which carries
  the same text).

**Specs**:

- `transferErrorsSpec.js`: `BILL_PAYMENT_TRANSACTION` on a linked row gives the mapped message.
- `BankAccountDetailControllerSpec.js`: a 409 `BILL_PAYMENT_TRANSACTION` on delete shows the
  mapped message, and other 409s are unchanged.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx`:
  replace Delete with the hint on bill-pair rows.
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferRow.js`:
  the `isBillPaymentPair` predicate.
- `frontend/assets/js/components/resources/bank/common/transfers/BillPaymentUndoHint.jsx` (new):
  the hint component.
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferErrors.js`:
  `BILL_PAYMENT_TRANSACTION` in `TRANSFER_MESSAGES`.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelperSpec.js`:
  bill-pair, charge and manual-transfer rows.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/transferRowSpec.js`:
  the predicate.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/BillPaymentUndoHintSpec.js`
  (new).
- `frontend/specs/assets/js/components/resources/bank/common/transfers/controllers/transferErrorsSpec.js`:
  the new code.
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailControllerSpec.js`:
  the delete error.

## CI Checks

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes

- **No link to the bill**: there is no link from the row to the bill in v1.
