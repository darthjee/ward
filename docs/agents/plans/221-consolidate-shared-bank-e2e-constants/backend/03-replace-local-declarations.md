# Replace local declarations in specs
In each spec below, delete the local declarations and add a single import from `./support/bank-e2e.js` that lists only the names the spec actually uses. Place the import in `import/order` position. Remove `ALICE_ORG` from a spec's `build-bank-test-app` import if it was used only by `CONTEXTS`.

| Spec (`backend/src/bank/tests/`) | Local names to remove |
| --- | --- |
| `accountant.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `calendar.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `debt-accounts.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `investment-accounts.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `provider-bills.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `provider-expense-accounts.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `schedule-fields.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName`, `ACCOUNT_NOT_FOUND`, `CURRENCY_MISMATCH` |
| `transfers.e2e-spec.ts` | `Body`, `CONTEXTS`, `uniqueName` |
| `org-roles.e2e-spec.ts` | `Body`, `uniqueName` |
| `bill-payment-undo-locks.e2e-spec.ts` | `uniqueName` (its `CONTEXTS` import is handled in step 04) |
| `bills.crud.e2e-spec.ts` | `CURRENCY_MISMATCH` (its other imports are handled in step 04) |

Test bodies stay untouched.

## Files to Change
- `backend/src/bank/tests/accountant.e2e-spec.ts` — local declarations replaced by an import.
- `backend/src/bank/tests/calendar.e2e-spec.ts` — same.
- `backend/src/bank/tests/debt-accounts.e2e-spec.ts` — same.
- `backend/src/bank/tests/investment-accounts.e2e-spec.ts` — same.
- `backend/src/bank/tests/provider-bills.e2e-spec.ts` — same.
- `backend/src/bank/tests/provider-expense-accounts.e2e-spec.ts` — same.
- `backend/src/bank/tests/schedule-fields.e2e-spec.ts` — same, including both error constants.
- `backend/src/bank/tests/transfers.e2e-spec.ts` — same.
- `backend/src/bank/tests/org-roles.e2e-spec.ts` — same.
- `backend/src/bank/tests/bill-payment-undo-locks.e2e-spec.ts` — local `uniqueName` removed.
- `backend/src/bank/tests/bills.crud.e2e-spec.ts` — local `CURRENCY_MISMATCH` removed.
