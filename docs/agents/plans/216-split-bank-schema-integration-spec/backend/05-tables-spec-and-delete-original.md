# Create tables spec and delete original
Create `bank-schema.tables.integration-spec.ts` with the same top-level scaffolding as step 03.

Move these blocks into it verbatim, in their original order:
- `bank_accounts`
- `bank_transactions`
- `bank_debt_details`
- `bank_investment_details`
- `bank_provider_expense_details`
- `bank_provider_bills`
- `bank_bill_payments`
- `bank_reconciliations`
- `bank_transfers`, with its local `seedTransferred`
- the `down` chain test (L957-1014)

These stay local to this file, copied verbatim:
- the table constants `TRANSACTIONS`, `INVESTMENT_DETAILS`, `RECONCILIATIONS`, `TRANSFERS`
- `PROVIDER_SCHEDULE_COLUMNS`
- the helpers `insertTransaction`, `insertDebtDetails`, `insertInvestmentDetails`, `insertProviderExpenseDetails`, `insertReconciliation`, `insertTransfer`

Imports:
- `type DataSource` from `typeorm`
- `columnInfo`, `indexColumns`, `indexNames`, `tableNames` from `./schema-inspection.js`
- `createTestDataSource`, `resetDatabase` from `./test-data-source.js`
- the shared constants and `insertAccount`, `insertBill`, `insertPayment` (and `Owner` if referenced) from `./support/bank-seed.js`

Once all three new files exist, delete `bank-schema.integration-spec.ts`. Confirm with grep that no other file imports from it.

## Files to Change
- `backend/src/database/tests/integration/bank-schema.tables.integration-spec.ts` — new
- `backend/src/database/tests/integration/bank-schema.integration-spec.ts` — delete
