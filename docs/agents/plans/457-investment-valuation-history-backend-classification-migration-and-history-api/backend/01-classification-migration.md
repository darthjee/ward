# Classification column and legacy migration

Add the nullable `bank_transactions.classification` `VARCHAR(16)` column (no default, index or
check constraint), backfill investment rows, and map it on the entity.

- New migration `BankAddTransactionsClassification20261231120035`, sorted after
  `20261231120034-bank-create-transfer-schedules`.
- `up`: add the column with raw SQL, guarded through `information_schema`. Then run one `UPDATE`
  joining `bank_accounts` on `type = 'investment'` (archived included, any date), restricted to
  `classification IS NULL`, with `updated_at = updated_at`. Map with a `CASE` over
  `LOWER(description) COLLATE utf8mb4_0900_bin` (`application`, `withdrawal`, `yield`, else
  `other`).
- `down`: drop the column, guarded the same way.
- Do not use `skipInProduction`: this is a real schema and data migration.
- New file for the closed type, shared by the entity, DTOs, writers and serializers: the four
  values, the `investment` type constant, and a helper returning `{ classification }` (stored value
  or `other`) for an investment account and `{}` otherwise.

Tests:
- Unit spec with the fake query runner: guards, statement order, idempotence branches.
- Integration spec: each word in several letter cases; accented, trailing and leading space,
  partial and free-text descriptions, both signs, go to `other`; non-investment rows stay `NULL`;
  archived investment rows are filled; `updated_at` unchanged; a second `up` is harmless and keeps
  already classified rows; a column added without backfill (partial failure) is completed; `down`
  drops the column.

Relies on:
- [model.md: Column](../../../specs/investment-valuation-history/model.md#column)
- [model.md: Legacy migration](../../../specs/investment-valuation-history/model.md#legacy-migration)
- [testing.md: Migration and write paths](../../../specs/investment-valuation-history/testing.md#migration-and-write-paths)

## Files to Change
- `backend/src/database/migrations/20261231120035-bank-add-transactions-classification.ts` — new migration.
- `backend/src/bank/transactions/transaction-classification.ts` — new: values, type, helpers.
- `backend/src/bank/entities/transaction.entity.ts` — nullable `classification` property.
- `backend/tests/support/database/integration/test-data-source.ts` — register the migration in `MIGRATIONS`.
- `backend/tests/database/migrations/bank-add-transactions-classification-migration.spec.ts` — new unit spec.
- `backend/tests/database/integration/bank-add-transactions-classification.integration-spec.ts` — new integration spec.
- `backend/tests/database/integration/bank-schema.transactions.integration-spec.ts` — update if it lists the table's columns.
