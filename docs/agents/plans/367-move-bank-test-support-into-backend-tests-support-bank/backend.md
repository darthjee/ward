# Backend Plan: Move Bank test support into backend/tests/support/bank

Main plan: [plan.md](plan.md)

## Overview
Rename-only move of Bank test support into `backend/tests/support/bank/`. Only the `backend` agent has work here.

## Context
- Source: `backend/tests/bank/support/` (49 files, sub-folders kept) and `backend/tests/bank/account.test-support.ts`, `backend/tests/bank/bank-controllers.test-support.ts`.
- Target: `backend/tests/support/bank/` with the same sub-folders and file names; the two root files become `account.ts` and `bank-controllers.ts`.
- Blocking sub-issues #365 (Database) and #366 (Auth) are merged, so the work can proceed.
- Rules from the issue: `git mv` only, no re-export files at old paths, keep `.js` extensions (`moduleResolution: NodeNext`), keep `import/order` alphabetized, no change to `backend/src/` or to Jest/TypeScript/ESLint config.
- Depth rules: files leaving `tests/bank/support/` keep their depth, so their `src/` paths stay the same. The two root files go one level deeper, so `'../../src/…'` becomes `'../../../src/…'`.
- If a support file was added since the issue was written, move it by the same rule.

## Steps

- [01 — Move the support folder](backend/01-move-support-folder.md)
- [02 — Move the two root test-support files](backend/02-move-root-test-support-files.md)
- [03 — Update imports and requireActual paths](backend/03-update-import-paths.md)
- [04 — Fix relative paths inside moved files](backend/04-fix-relative-paths-in-moved-files.md)
- [05 — Update documentation and the convention note](backend/05-update-documentation.md)
- [06 — Verify](backend/06-verify.md)

## CI Checks
- `backend`: `yarn coverage`, `yarn test:integration`, `yarn lint`, `yarn typecheck`, `yarn build` (run through `docker-compose run` against the backend service)

## Notes
- Expect about 120 files under `backend/tests/bank/` to change; count them again before starting (the issue says so too).
- 273 `jest.requireActual(...)` calls name these files as plain strings. Typecheck does not catch a wrong one; only running the specs does. Update them together with the imports.
- `in-memory/in-memory-reconciliation-repos.spec.ts` tests a double and moves with it. Jest's `testMatch` still collects it; the unchanged suite count confirms it.
- `in-memory/in-memory-bank-repos.ts` has 298 lines, close to the 300-line limit: do not add lines to it.
- Steps 01 to 04 must run in order: the renames come first, then import rewrites, then the relative-depth fixes inside the moved files.
