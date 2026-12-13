# Backend Plan: Move Bank bill specs into backend/tests/bank/bills/

Main plan: [plan.md](plan.md)

## Overview
Relocate the 15 bill specs into `backend/tests/bank/bills/`, keeping file contents identical except for relative import specifiers, `jest.mock` / `jest.requireActual` paths and, where ESLint `import/order` requires it, the order of import lines. Three commits, mirroring PR #291 (commit `0c81540`).

## Context
- Epic #277 groups the flat Bank test folder by concern. #259 (bank tests moved to `backend/tests/bank`) and #279 (accounts, PR #291) are merged; this issue starts from the current `main` layout.
- All 15 listed files exist at `backend/tests/bank/`; `bills/` does not exist yet. No other spec at the root belongs to `bills/`:
  - `provider-bill*` specs belong to the separate `provider-bills/` group and stay.
  - `provider-expense-accounts.bills-summary.e2e-spec.ts` is an account-type/provider spec and stays.
  - `support/bills.*`, `support/bill-payments.*`, `support/bill-payment-writer.fake-database.ts` are support files and stay in `support/`.
- Every relative specifier in the moved files is one of: `../../src/...`, `./support/...`, `./account.test-support.js`. No spec imports another spec; there is no `__dirname`, `import.meta`, `fs` path, glob, `require()` or dynamic `import()`.
- Nothing outside the moved files references them by path: `jest.config.mjs` (`roots: ['src','tests']`, depth-agnostic `testRegex`), `tsconfig.json` (`tests/**/*.ts`), `tsconfig.build.json` (excludes specs), the ESLint spec override (`**/*.spec.ts`, `**/*.e2e-spec.ts`), CircleCI, Makefile and scripts all keep working unchanged.

## Steps

- [01 — Pure rename with git mv](backend/01-git-mv-bill-specs.md)
- [02 — Rewrite relative specifiers](backend/02-rewrite-specifiers.md)
- [03 — Reorder imports for import/order and verify](backend/03-reorder-imports-and-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`; confirm `dist/` contains no test files)

## Notes
- Do not touch `support/`, other root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit.
- Record the suite/test counts and coverage percentages from `main` before the move, and compare after: they must be identical.
- A `jest.mock` path that resolves to a *different* existing file silently swaps the mock, so review every changed mock line (both the mocked `src/` path and the `requireActual` support path).
- `bill-payment.writer.spec.ts` contains a comment mentioning `bill-payment.writer.undo-locks.spec.ts`. It is not an import; leave it unchanged.
- If a new bill spec appears on `main` before implementation, apply #277's placement rule (folder of the unit under test); if unclear, leave it at the root and mention it in the PR.
