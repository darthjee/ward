# Create schedule-fields spec
Create `bank-schema.schedule-fields.integration-spec.ts` with a top-level `describe`, plus `let ds`, `beforeAll`, `beforeEach` and `afterAll` copied from L111-124.

Move these blocks into it verbatim:
- `schedule fields` (L492-529)
- `schedule fields backfill` (L531-553), keeping its nested `beforeEach` that calls `runMigrationsUpTo(ds, 'BankAddTransactionsSentToAccountantAt20261108120021')`

Locals and imports:
- Keep `SCHEDULE_TABLES = [DEBT_DETAILS]` local to this file.
- `type DataSource` from `typeorm`
- `columnInfo` from `./schema-inspection.js`
- `createTestDataSource`, `resetDatabase`, `runMigrationsUpTo` from `./test-data-source.js`
- `ACCOUNTS`, `DEBT_DETAILS`, `insertAccount` from `./support/bank-seed.js`

Import only what the file uses.

## Files to Change
- `backend/src/database/tests/integration/bank-schema.schedule-fields.integration-spec.ts` — new
