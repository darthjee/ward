# Add the migrated data source lifecycle helper

Create `backend/src/database/tests/integration/support/migrated-data-source.ts` exporting
`useMigratedDataSource(): () => DataSource`. Called inside a `describe`, it registers:

- `beforeAll`: `ds = await createTestDataSource()`
- `beforeEach`: `await resetDatabase(ds); await ds.runMigrations();`
- `afterAll`: `await ds.destroy()`

and returns a getter returning the current `DataSource` (the instance only exists after
`beforeAll` runs, so callers must call the getter inside hooks/tests, not at describe time).
Import `createTestDataSource` / `resetDatabase` from `../test-data-source.js`. Add JSDoc per the
`**/*.ts` lint rules. Only the new files from this issue use it.

## Files to Change
- `backend/src/database/tests/integration/support/migrated-data-source.ts` — new (~30 lines)
