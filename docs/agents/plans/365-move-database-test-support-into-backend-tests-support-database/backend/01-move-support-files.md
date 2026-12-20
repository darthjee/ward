# Move the six support files with git mv

Move the Database harness files to their new locations using `git mv`, so review shows renames. Make no content edits in this step.

## Files to Change
- `backend/tests/database/support/fake-query-runner.ts` — moves to `backend/tests/support/database/fake-query-runner.ts`
- `backend/tests/database/integration/support/account-details-table.behavior.ts` — moves to `backend/tests/support/database/integration/account-details-table.behavior.ts`
- `backend/tests/database/integration/support/bank-seed.ts` — moves to `backend/tests/support/database/integration/bank-seed.ts`
- `backend/tests/database/integration/support/migrated-data-source.ts` — moves to `backend/tests/support/database/integration/migrated-data-source.ts`
- `backend/tests/database/integration/test-data-source.ts` — moves to `backend/tests/support/database/integration/test-data-source.ts`
- `backend/tests/database/integration/schema-inspection.ts` — moves to `backend/tests/support/database/integration/schema-inspection.ts`
