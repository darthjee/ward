# Update Database importers (integration and migration specs)

Update every spec under `backend/tests/database/` that imported the moved harness. The issue's importer list omits these, so this step must cover them.

- 16 integration specs in `backend/tests/database/integration/*.integration-spec.ts` import `./test-data-source.js`, `./schema-inspection.js`, `./support/bank-seed.js`, `./support/migrated-data-source.js` or `./support/account-details-table.behavior.js`. Each becomes `../../support/database/integration/<file>.js` (or the matching path for the moved file).
- 19 migration specs in `backend/tests/database/migrations/*.spec.ts` import `'../support/fake-query-runner.js'` (line 3 in most, lines 6 to 9 in some). Each becomes `'../../support/database/fake-query-runner.js'`.
- `backend/tests/database/mysql-ssl.spec.ts` imports nothing from the harness and is left alone.
- Specs that stay in `tests/database/` keep their own content; only the paths change. Reorder import lines where ESLint's alphabetized `import/order` requires it.

## Files to Change
- `backend/tests/database/integration/*.integration-spec.ts` — 16 files, import paths to `tests/support/database/integration/`
- `backend/tests/database/migrations/*.spec.ts` — 19 files, import path to `tests/support/database/fake-query-runner.js`
