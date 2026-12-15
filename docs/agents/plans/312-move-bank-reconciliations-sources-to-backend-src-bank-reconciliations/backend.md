# Backend Plan: Move bank reconciliations sources to backend/src/bank/reconciliations

Main plan: [plan.md](plan.md)

## Overview
Move 13 files with `git mv`, rewrite the import paths in 19 other source files and 53 test files, and
update one path in the docs. Only import lines (paths and their order) and one path in a test comment
change.

## Context
Part of Epic #297, after `accountant/` (#310) and `calendar/` (#311), which are the pattern to copy
(`git show b1befa5`, `git show 682adbd`). `tests/bank/reconciliations/` already exists, so no spec
moves. Other concerns import these files heavily; those cross-concern imports are allowed and stay.

## Steps

- [01 — Move the sources and fix source imports](backend/01-move-sources.md)
- [02 — Fix test imports and mock paths](backend/02-fix-tests.md)
- [03 — Update the docs and verify](backend/03-docs-and-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Never run `yarn` on the host; use the commands above.
- The issue counts 37 e2e specs with the `reconciliation.query.js` mock. There are 36 `jest.mock` calls;
  the 37th match is a comment in `tests/bank/support/in-memory-reconciliation.query.ts`. Update it too.
- `yarn typecheck` does not check `jest.mock` string paths. Only the grep in step 02 and the test run do.
- `account-reconciliation-guard.ts` matches a loose `reconciliation-` search but belongs to accounts.
  Neither move it nor rewrite imports of it.
- `entities/reconciliation.entity.ts` also stays. Only its relative path changes, inside the moved files.
- The only file outside `backend/` is one docs line, small enough to stay with this owner.
