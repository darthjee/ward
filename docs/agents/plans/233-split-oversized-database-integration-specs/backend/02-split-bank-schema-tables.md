# Split bank-schema.tables

1. **Move seeds into `support/bank-seed.ts`** (additive): the constants `TRANSACTIONS`,
   `INVESTMENT_DETAILS`, `RECONCILIATIONS`, `TRANSFERS`, `PROVIDER_SCHEDULE_COLUMNS` and the
   raw-SQL helpers `insertTransaction(ds, accountId)`, `insertDebtDetails`,
   `insertInvestmentDetails`, `insertProviderExpenseDetails`,
   `insertReconciliation(ds, accountId, reconciled = false)`, `insertTransfer(ds)` — unchanged
   signatures, with JSDoc. Expected ~165 lines; only if it exceeds 300, put the new ones in a
   sibling `support/bank-schema-seed.ts` instead.
2. **Shared behavior** `support/account-details-table.behavior.ts` exporting
   `itBehavesLikeAnAccountDetailsTable(...)`, registering the three common `it`s
   (`uses account_id as the primary key`, `rejects details of an unknown account`,
   `deletes the details with their account (FK ON DELETE CASCADE)`). It takes what differs between
   the three tables: the table constant, the insert-details helper, the account name
   ('Car loan' / 'CDB' / 'Accountant'), and the `() => DataSource` getter. Keep the `it` titles
   byte-identical; the column/type checks (including the `it.each` over
   `PROVIDER_SCHEDULE_COLUMNS`) stay in the spec per table.
3. **New specs**, each with top-level `describe('bank schema (MySQL)')` calling
   `useMigratedDataSource()`, nested describes moved verbatim (only `ds` → getter changes):

   | New file | Nested describes | it |
   | --- | --- | --- |
   | `bank-schema.accounts.integration-spec.ts` | `bank_accounts` | 10 |
   | `bank-schema.transactions.integration-spec.ts` | `bank_transactions`, `bank_transfers` (with its local `seedTransferred`) | 12 |
   | `bank-schema.account-details.integration-spec.ts` | `bank_debt_details`, `bank_investment_details`, `bank_provider_expense_details` | 12 + 1 `it.each` |
   | `bank-schema.bills.integration-spec.ts` | `bank_provider_bills`, `bank_bill_payments` | 10 |
   | `bank-schema.reconciliations.integration-spec.ts` | `bank_reconciliations` | 8 |
   | `bank-schema.down.integration-spec.ts` | `down` | 1 |

   (Counts are `it`/`it.each` per file as tests run; with the shared behavior the account-details
   file has fewer literal `it(` calls but the same 12 + 1 executed cases.)
4. Delete `bank-schema.tables.integration-spec.ts`.

## Files to Change
- `backend/src/database/tests/integration/support/bank-seed.ts` — add the moved constants and helpers
- `backend/src/database/tests/integration/support/account-details-table.behavior.ts` — new shared behavior
- `backend/src/database/tests/integration/bank-schema.accounts.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.transactions.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.account-details.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.bills.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.reconciliations.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.down.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.tables.integration-spec.ts` — delete
