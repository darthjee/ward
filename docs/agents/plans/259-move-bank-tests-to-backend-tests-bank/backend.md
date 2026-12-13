# Backend Plan: Move bank tests to backend/tests/bank

Main plan: [plan.md](plan.md)

## Overview
Part of Epic #253. Relocate the bank module's test tree from `backend/src/bank/tests/` to `backend/tests/bank/` in a single PR, following the pattern set by the health move (#254, commit 003eb6b). Test content changes only in import and mock paths.

## Context
- Current layout: 191 files, all `.ts`. `support/` is the only subfolder.
  - Top level (144 files): 86 `*.spec.ts`, 56 `*.e2e-spec.ts`, plus 2 helpers (`account.test-support.ts`, `bank-controllers.test-support.ts`).
  - `support/` (47 files): 1 real spec (`in-memory-reconciliation-repos.spec.ts`), plus 46 helpers. One helper is `account-type-spec.ts`; it is not a spec, because it doesn't match the test regex.
  - There are no `*.integration-spec.ts` files, fixtures, snapshots, or filesystem-path usages (`__dirname`, `readFileSync`, etc.).
- The moved files import only from `src/bank` and `src/core`. Nothing imports another module's `tests/` folder, and nothing outside `src/bank/tests` imports from it.
- Tooling is already in place from #254, so no config change is needed:
  - `jest.config.mjs` uses `rootDir: '.'` and `roots: ['src','tests']`. Its `moduleNameMapper` strips the `.js` suffix, which also applies to `jest.mock` paths.
  - `tsconfig.json` includes `tests/**/*.ts`, and `tsconfig.build.json` is pinned to `src`.
  - `eslint` covers `src tests`, and the Jest globals in the ESLint config are keyed by filename glob, not by location.
- Conventions: use plain relative imports into `src/` with an explicit `.js` suffix (no path alias), and use `git mv` so history follows.

## Steps

- [01 — Record baseline and move the files](backend/01-move-files.md)
- [02 — Rewrite import and mock specifiers](backend/02-rewrite-specifiers.md)
- [03 — Verify parity](backend/03-verify-parity.md)

## CI Checks
Run every command through `docker-compose run` against the backend service, never on the host.
- `backend`: `yarn coverage` (CI job: `backend_tests`)
- `backend`: `yarn test:integration` (CI job: `backend_integration`; bank has no integration specs, but the issue requires the counts to be unchanged)
- `backend`: `yarn lint` (CI job: `backend_checks`)
- `backend`: `yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `yarn build` (CI job: `backend_build`)

## Notes
- **Coverage shift (acceptance-criteria risk):** `collectCoverageFrom` is `src/**/*.(t|j)s` minus spec, e2e and integration files. So the 47 non-spec helpers under `src/bank/tests/` (`support/*.ts`, `*.test-support.ts`, `support/account-type-spec.ts`) are counted in coverage today. After the move they drop out, which is the intended effect ("no `tests/` file appears in the coverage report"). The overall percentage may move slightly because of this, but production-file coverage should be identical. Compare per-file percentages for `src/bank/**` production files rather than only the total, and mention the shift in the PR description. There is no `coverageThreshold`, so nothing fails.
- **Silent mock misses:** if a `jest.mock` path is left unrewritten, the real module is silently used instead of the mock. Step 03's check for leftover `'../` specifiers that escape `tests/` is the guard against this.
- **Docs (architect, after the backend work):** `docs/agents/architecture/modular-pattern.md:60` references `src/bank/tests/support/build-bank-test-app.ts`. Update it to `tests/bank/support/build-bank-test-app.ts`. This is architect scope, not backend.
- This issue does not depend on the core/auth/database/mail sub-issues of Epic #253.
