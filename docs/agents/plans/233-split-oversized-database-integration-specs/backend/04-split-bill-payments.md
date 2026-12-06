# Split bill-payments

1. **`support/bill-payments-setup.ts`**: move the shared setup —
   `PAID`, `ALICE`, `settle(ms = 300)`, an `insertAccount(accounts, type)` taking the repository,
   and a wiring helper that builds the repositories (`accounts`, `payments`, `transactions`,
   `bills`), the `ReconciliationQuery` and the `BillPaymentWriter` exactly as the current
   `beforeAll` does. Suggested shape: `useBillPaymentsSetup(getDs: () => DataSource): () => BillPaymentsSetup`
   registering a `beforeAll` and returning a getter for an object holding those members (the
   caller invokes it after `useMigratedDataSource()`). JSDoc per lint rules (~80–100 lines).
2. **New specs**, both keeping top-level `describe('bill payment writes (MySQL)')`:

   | New file | Content | it |
   | --- | --- | --- |
   | `bill-payments.writes.integration-spec.ts` | top-level write + undo `it`, `the linked pair`, `undo under the reconciliation locks`, the top-level unique-key race rollback `it` | 8 |
   | `bill-payments.races.integration-spec.ts` | `races past the pre-checks (row locks)` including nested `recurring provider bills` (local `insertBill`/`oneOff`/`insertRecurring`/`recurring` stay local, along with the `BillService`/`ProviderBillService`/`ProviderBillResolver` usage) | 6 |

   Keep the order of tests and the local `pay` helpers as they are (de-duplicating the two
   near-identical `pay` helpers is optional and must not change behavior).
3. Delete `bill-payments.integration-spec.ts`.

## Files to Change
- `backend/src/database/tests/integration/support/bill-payments-setup.ts` — new
- `backend/src/database/tests/integration/bill-payments.writes.integration-spec.ts` — new
- `backend/src/database/tests/integration/bill-payments.races.integration-spec.ts` — new
- `backend/src/database/tests/integration/bill-payments.integration-spec.ts` — delete
