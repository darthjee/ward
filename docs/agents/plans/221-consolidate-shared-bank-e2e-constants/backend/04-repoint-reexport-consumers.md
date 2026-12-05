# Repoint specs that used the re-exports
Move the five names out of the support-module imports and into a direct import from `./support/bank-e2e.js`. Keep every other helper on its current import. Each spec must end up with exactly one import per name, with no duplicate identifiers. Merge this import with the one added in step 03 where a spec has both.

From `./support/reconciliation-e2e.js` (move `CONTEXTS`; keep `reconciliationClient` / `type ReconciliationClient`):
- `reconciliations.e2e-spec.ts`, `reconciliation-ticks.e2e-spec.ts`, `reconciliation-bounds.e2e-spec.ts`, `reconciliation-lifecycle.e2e-spec.ts`, `transfer-locks.e2e-spec.ts`, `transaction-locks.e2e-spec.ts`, `account-reconciliation-locks.e2e-spec.ts`, `bill-payment-undo-locks.e2e-spec.ts`.
- `transactions.e2e-spec.ts` imports only `reconciliationClient`. Leave it unchanged.

From `./support/bill-payments.fixtures.js`:
- `bill-payments.pay.e2e-spec.ts`: `ACCOUNT_NOT_FOUND`, `type Body`, `CONTEXTS`, `uniqueName`
- `bill-payments.undo.e2e-spec.ts`: `ACCOUNT_NOT_FOUND`, `CONTEXTS`
- `bill-payments.history.e2e-spec.ts`: `CONTEXTS`, `uniqueName`, `type Body`

From `./support/bills.fixtures.js`:
- `bills.crud.e2e-spec.ts`: `ACCOUNT_NOT_FOUND`, `CONTEXTS`, `uniqueName`, `type Body` (plus `CURRENCY_MISMATCH` from step 03)
- `bills.not-found.e2e-spec.ts`: `type Body`, `CONTEXTS`
- `bills.races.e2e-spec.ts`: `CONTEXTS`

If a support import ends up empty, remove it.

## Files to Change
- `backend/src/bank/tests/reconciliations.e2e-spec.ts` — `CONTEXTS` from bank-e2e.
- `backend/src/bank/tests/reconciliation-ticks.e2e-spec.ts` — same.
- `backend/src/bank/tests/reconciliation-bounds.e2e-spec.ts` — same.
- `backend/src/bank/tests/reconciliation-lifecycle.e2e-spec.ts` — same.
- `backend/src/bank/tests/transfer-locks.e2e-spec.ts` — same.
- `backend/src/bank/tests/transaction-locks.e2e-spec.ts` — same.
- `backend/src/bank/tests/account-reconciliation-locks.e2e-spec.ts` — same.
- `backend/src/bank/tests/bill-payment-undo-locks.e2e-spec.ts` — same, merged with step 03's `uniqueName`.
- `backend/src/bank/tests/bill-payments.pay.e2e-spec.ts` — shared names from bank-e2e.
- `backend/src/bank/tests/bill-payments.undo.e2e-spec.ts` — same.
- `backend/src/bank/tests/bill-payments.history.e2e-spec.ts` — same.
- `backend/src/bank/tests/bills.crud.e2e-spec.ts` — same, merged with step 03's `CURRENCY_MISMATCH`.
- `backend/src/bank/tests/bills.not-found.e2e-spec.ts` — same.
- `backend/src/bank/tests/bills.races.e2e-spec.ts` — same.
