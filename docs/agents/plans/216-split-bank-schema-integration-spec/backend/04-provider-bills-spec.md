# Create provider-bills spec
Create `bank-schema.provider-bills.integration-spec.ts` with the same top-level scaffolding as step 03: `describe`, `let ds`, `beforeAll`, `beforeEach` with `resetDatabase` and then `ds.runMigrations()`, and `afterAll`.

Move these blocks into it verbatim:
- `expand provider bills` (L555-717)
  - its locals `seedProvider`, `seedPayment` and `recurringBills`
  - its `beforeEach` with `runMigrationsUpTo`
  - the nested `backfill`, `pre-flight` and `down` blocks
- `contract provider bills` (L719-813)
  - its locals `seedProvider`, `seedRecurring`, `schedules`, `runDown` and `count`
  - It relies on the fully migrated state from the outer `beforeEach`, so keep that `beforeEach` unchanged.

Imports:
- `type DataSource` from `typeorm`
- `columnInfo`, `indexColumns`, `tableNames` from `./schema-inspection.js`
- `createTestDataSource`, `resetDatabase`, `runMigrationsUpTo` from `./test-data-source.js`
- `ACCOUNTS`, `BILL_PAYMENTS`, `BILLS`, `DEBT_DETAILS`, `insertAccount`, `insertBill`, `insertPayment`, `OLD_BILLS`, `PROVIDER_EXPENSE_DETAILS` from `./support/bank-seed.js`
- `ALTER_BILLS_SQL`, `BankExpandProviderBills20261117120025` from `../../migrations/20261117120025-bank-expand-provider-bills.js`
- `BankContractProviderBills20261120120026` from `../../migrations/20261120120026-bank-contract-provider-bills.js`

Drop any import the moved blocks don't actually reference, so `no-unused-vars` passes.

## Files to Change
- `backend/src/database/tests/integration/bank-schema.provider-bills.integration-spec.ts` — new
