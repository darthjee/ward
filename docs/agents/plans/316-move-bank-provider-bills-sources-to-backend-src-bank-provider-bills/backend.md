# Backend Plan: Move bank provider-bills sources to backend/src/bank/provider-bills

Main plan: [plan.md](plan.md)

## Overview
One `git mv` pass, one mechanical path rewrite in `src/` and `tests/`, then a full verification against a baseline. No spec file moves.

## Context
- Part of Epic #297. Blocked by #315, which follows #314. Both were still open when this plan was written (checked at `e33800b`, where #313 is merged). Do not start until both are on `main` and merged into `issue-316`.
- References below were counted at `e33800b`. #314 and #315 edit some of the same files, so search again instead of trusting line numbers or counts.
- Layout to copy: `backend/src/bank/reconciliations/` and `backend/src/bank/transfer-links/`.

## Implementation Steps

### Step 1 — Move the files and rewrite the paths
1. Before touching anything, record the baseline: suite and test counts plus coverage from `yarn coverage`, and suite and test counts from `yarn test:integration`.
2. `git mv` the 11 sources into `backend/src/bank/provider-bills/` and the 3 DTOs into `backend/src/bank/provider-bills/dto/`.
3. Fix the moved files' own imports:
   - Sources: siblings in this concern keep `./x.js`, and this concern's DTOs keep `./dto/x.js`. Everything else at the Bank root, including `./entities/`, becomes `../x.js`; `../core/` becomes `../../core/`.
   - `./dto/pay-occurrence.dto.js` becomes `../dto/pay-occurrence.dto.js` (in `provider-bill-payment.service.ts` and `provider-bill-payments.controller.ts`), because that DTO stays until #317.
   - DTOs: `./field-validators.js` becomes `../../dto/field-validators.js`, `../entities/` becomes `../../entities/`, and `../../core/` becomes `../../../core/`. `update-provider-bill.dto.ts` keeps `./create-provider-bill.dto.js`. `list-provider-bills-query.dto.ts` has no relative import and needs no edit.
4. Fix the other source files: insert `provider-bills/` into each path that names a moved file. `bank.module.ts` also has two `export { ... } from` lines to fix. Keep every `import type` as it is.
5. Fix the tests: in every `.ts` under `backend/tests/`, change `src/bank/<moved file>` to `src/bank/provider-bills/<moved file>`, and `src/bank/dto/<moved dto>` to `src/bank/provider-bills/dto/<moved dto>`. This covers plain imports and the 56 `jest.mock` calls for `provider-bills-summary.query.js` (53 start with `../../../src`, 3 with `../../src`). Match on the `src/bank/` prefix so that `support/in-memory-provider-bills-summary.query.js` is not changed.
6. Run `yarn lint_fix` to restore the `import/order` sorting, which the new paths will break. Check with `git diff` that it only reordered imports.

### Step 2 — Verify
1. Search for leftovers. Both commands must print nothing:
   ```bash
   cd backend
   find src/bank -maxdepth 1 -name 'provider-bill*'; find src/bank/dto -name '*provider-bill*'
   grep -rnE "src/bank/(dto/(create|update|list)-provider-bill|provider-bill[a-z-]*\.)" tests
   ```
   Stale paths inside `src/` are caught by `yarn typecheck`. A stale `jest.mock` path is not, so the grep and the test run are what cover those.
2. Run every command in "CI Checks". Suite and test counts must equal the baseline, and coverage must not drop. Confirm that `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
3. Stage everything and run `git diff --cached -M --stat`. All 14 moved files must appear as renames, with only import lines changed.
4. Search `docs/` (outside `issues/` and `plans/`) for moved source paths. There were none at planning time; if one has appeared, report it to the architect.
5. Put both sets of counts in the commit message and the PR description.

## Files to Change

Moved to `backend/src/bank/provider-bills/`:
- `provider-bills.controller.ts`, `provider-bill.service.ts`, `provider-bill-response.ts`, `provider-bill-checks.ts`, `provider-bill-conflicts.ts`, `provider-bill-fields.ts`, `provider-bill.resolver.ts`, `provider-bill.schedule.ts`, `provider-bills-summary.query.ts`, `provider-bill-payments.controller.ts`, `provider-bill-payment.service.ts`

Moved to `backend/src/bank/provider-bills/dto/`:
- `create-provider-bill.dto.ts`, `update-provider-bill.dto.ts`, `list-provider-bills-query.dto.ts`

Import paths only, in `backend/src/bank/`:
- `bank.module.ts` — 4 imports and 2 re-exports
- `bank-module.loader.ts` — 2 type imports
- `bank-routes.module.ts` — 2 controller imports
- `bill-history.service.ts` — resolver and schedule
- `bill-schedule.ts`, `bill-payment.writer.ts` — schedule
- `account-types/provider-expense-account.handler.ts` — checks and summary query

Import paths only, in `backend/tests/`:
- `bank/provider-bills/` — `provider-bill-dtos.spec.ts`, `provider-bill.resolver.spec.ts`, `provider-bill.schedule.spec.ts`, `provider-bills-summary.query.spec.ts`
- `bank/support/` — `in-memory-bank-repos.ts`, `in-memory-provider-bills-summary.query.ts`
- `database/integration/` — `provider-bills`, `provider-bills-summary`, `bills-calendar` and `bill-payments.races` (`*.integration-spec.ts`)
- 56 files under `bank/` — the `jest.mock` path of `provider-bills-summary.query.js`

## CI Checks
Run from the repository root, always through docker-compose:
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- `provider-bill.schedule.ts` is imported by `bill-schedule.ts`, while `provider-bill.resolver.ts` and `provider-bill-payment.service.ts` import `bill-schedule.ts`. These cross-concern links already exist; keep them, and do not restructure anything to remove them.
- Files this concern imports but does not own stay put, even without being listed in the issue: `account-refs.ts`, `account-conflicts.ts` and `paying-account.resolver.ts`.
- Some moved files will fall below 90% similarity because of the import edits alone. Git's default 50% threshold is the one that applies here.
- No endpoint, proxy or cache change, so no `security` or `cache` review is needed.
