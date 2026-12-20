# Update spec and support imports to the new paths

Rewrite every import of a moved file across `backend/tests/` so it points at
`backend/tests/support/auth/` (about 54 files under `backend/tests/auth/` mention these paths).
Rules:

- Change only the import paths and the order of import lines. Keep the `.js` extension.
- Run ESLint's `import/order` fix where it requires reordering, and check that the result is
  still alphabetized.
- Do not change `backend/src/`, the Jest, TypeScript or ESLint settings. They match `tests/**`,
  so they already cover the new folder.
- Specs that import `./owner-scoped.e2e-test-support.js` or
  `./organization.controller.e2e-test-support.js` (for example
  `backend/tests/auth/owner-scoped.e2e-spec.ts`) now use the new `../support/auth/…` paths.

## Files to Change
- `backend/tests/auth/**/*.ts` — the about 54 specs and support files that import a moved file; path and import order only
- `backend/tests/bank/**/*.ts` and any other `backend/tests/**/*.ts` that import a moved Auth support file — path only, if any exist

Confirm with the search in step 04 before moving on.
