# Update relative imports inside the moved files

Fix the imports inside the moved files so they resolve from their new locations. Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).

- `test-data-source.ts` goes one level deeper: its 46 `'../../../src/…'` imports (lines 3 to 48) become `'../../../../src/…'`.
- `schema-inspection.ts` has no `src/` imports (its only import is `import type { DataSource } from 'typeorm'`), so only its own path moves and no import changes.
- `migrated-data-source.ts`: `'../test-data-source.js'` becomes `'./test-data-source.js'`, since both files now sit in the same folder.
- `account-details-table.behavior.ts` (`'./bank-seed.js'`) and `bank-seed.ts` need no change because they move together.
- `fake-query-runner.ts` has no relative imports to change.

Do not change any other content. Keep `MIGRATIONS` entries intact, adding none and removing none.

## Files to Change
- `backend/tests/support/database/integration/test-data-source.ts` — 46 `src/` import paths gain one `../`
- `backend/tests/support/database/integration/migrated-data-source.ts` — `'../test-data-source.js'` becomes `'./test-data-source.js'`
