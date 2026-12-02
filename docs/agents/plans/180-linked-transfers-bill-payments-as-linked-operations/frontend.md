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

All paths are under `frontend/assets/js/components/resources/bank/`.

- **Ledger rows**: `common/detail/helpers/LedgerTableHelper.jsx`.
  - `renderEdit` hides Edit when `payment_generated && !canEditPaymentTransactions`. That is the
    admin gate, and it stays as is.
  - `renderDelete` hides Delete when `!canDelete || isCleared(transaction)`.
- **Row hints**: small components in `common/reconciliation/` (`ClearedMarker.jsx`,
  `UnreconciledWarningBadge.jsx`) that return null when not applicable.
- **Delete errors**: they go through `BankAccountDetailController.handleError`, which calls plain
  `classifyError` (`common/bankErrors.js`) and has no code map. There is no i18n layer.
- **Prerequisite**: the ⇄ marker and the "also updates `<counterpart>`" amount hint come from
  #186. Nothing transfer-related exists yet in the frontend. Once #186 is merged, both apply to bill
  pairs automatically, because they key on `transfer` alone. Verify that no `payment_generated`
  condition in #186 suppresses them.

## Implementation Steps

### Step 1 — Delete lock and Undo hint on bill-pair rows

1. Add a predicate `isBillPaymentPair(transaction)`, returning
   `Boolean(transaction.payment_generated && transaction.transfer)`. Put it in a small helper
   module next to the ledger helper, e.g. `common/detail/helpers/billPaymentPair.js`.
2. Add a hint component `common/detail/components/BillPaymentUndoHint.jsx`, or place it next to
   the existing row hints.
   - It renders the text "Undo the payment from the bill" for bill-pair rows.
   - It returns null otherwise.
3. In `LedgerTableHelper.renderDelete`:
   - when `isBillPaymentPair(transaction)`, render the hint instead of the Delete button;
   - keep the existing `!canDelete` and `isCleared` short-circuits.
4. Show the hint only where Delete would otherwise be possible. Rows in an archived account
   (`readOnly`) show no actions, as today.
5. The charge row (`payment_generated` without `transfer`) and manual-transfer rows keep their
   Delete button.

**Specs**:

- `LedgerTableHelperSpec.js`: extend the `ROWS` fixture with:
  - a bill-pair row;
  - a charge row;
  - a manual-transfer row.

  Then assert:
  - Delete is hidden and the hint is shown on the bill pair;
  - Delete is present on the others;
  - Edit gating is unchanged.
- A spec for the predicate and for the hint component.

### Step 2 — Map `BILL_PAYMENT_TRANSACTION` to the Undo message

Map the new error code to a fixed message, so a race (for example a stale page) still shows the
right text.

- Add `BILL_PAYMENT_TRANSACTION → "Undo the payment from the bill instead."` as a code-to-message
  map in `common/bankErrors.js`, or as a small map used by the detail controllers. Follow the
  `RECONCILIATION_MESSAGES` `Map` pattern.
- Apply it in `BankAccountDetailController.handleError` (delete).
- Apply it in `LedgerFormController.handleError` too, which is harmless: PATCH never returns this
  code, but the shared mapper keeps both controllers consistent.
- Unknown codes still fall back to the server message.

**Specs**: `BankAccountDetailControllerSpec.js`, covering:

- a 409 `BILL_PAYMENT_TRANSACTION` on delete shows the mapped message;
- other 409s are unchanged.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx`:
  replace Delete with the hint on bill-pair rows.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/billPaymentPair.js` (new):
  the `isBillPaymentPair` predicate.
- `frontend/assets/js/components/resources/bank/common/detail/components/BillPaymentUndoHint.jsx`
  (new): the hint component.
- `frontend/assets/js/components/resources/bank/common/bankErrors.js`: the code-to-message map
  with `BILL_PAYMENT_TRANSACTION`.
- `frontend/assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailController.js`:
  use the mapped message in `handleError`.
- `frontend/assets/js/components/resources/bank/common/detail/controllers/LedgerFormController.js`:
  use the same mapper.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelperSpec.js`:
  bill-pair, charge and manual-transfer rows.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/billPaymentPairSpec.js`
  (new).
- `frontend/specs/assets/js/components/resources/bank/common/detail/components/BillPaymentUndoHintSpec.js`
  (new).
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailControllerSpec.js`:
  the error mapping.
- `frontend/specs/assets/js/components/resources/bank/common/bankErrorsSpec.js`: the map, if the
  map lives in `bankErrors.js`.

## CI Checks

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes

- **Blocking dependency**: #186. Its marker and amount hint must exist. If #186 restricts them to
  `payment_generated: false` rows, lift that restriction for bill pairs.
- **Amount hint**: "also updates `<counterpart>`" only shows to admins on bill pairs, because Edit
  is already hidden for `user` on payment-generated rows.
- **No link to the bill**: there is no link from the row to the bill in v1.
