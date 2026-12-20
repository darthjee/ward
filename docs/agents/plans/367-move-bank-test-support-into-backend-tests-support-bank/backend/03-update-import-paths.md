# Update imports and requireActual paths

Rewrite every reference to the moved files across `backend/tests/` (about 120 files under `tests/bank/` and any other test folder that imports them) so it points at the new location:
- `tests/bank/support/<path>` becomes `tests/support/bank/<path>`
- `tests/bank/account.test-support` becomes `tests/support/bank/account`
- `tests/bank/bank-controllers.test-support` becomes `tests/support/bank/bank-controllers`

Cover both static `import` / `export from` statements and the 273 `jest.requireActual(...)` string arguments. Keep the `.js` extension on every relative path. Reorder import lines where ESLint's alphabetized `import/order` requires it, and change nothing else in the file.

## Files to Change
- `backend/tests/bank/**/*.spec.ts`, `backend/tests/bank/**/*.e2e-spec.ts` — update import specifiers and `jest.requireActual` strings to the new support paths (about 120 files in total)
- `backend/tests/support/**` (moved files) — update any import or `requireActual` that pointed at the old `tests/bank/support` or `*.test-support` paths
- `backend/tests/**` outside `bank/` — update any import of the moved Bank support files, if present
