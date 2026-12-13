# Issue: Move Bank reconciliation specs into backend/tests/bank/reconciliations/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 14 reconciliation specs from the flat `backend/tests/bank/` folder into a new `backend/tests/bank/reconciliations/` subfolder, so the specs of one concern sit together, following the same pattern as #279 (`accounts/`), #280 (`account-types/`) and #281 (`bills/`). The move is content-preserving: only directories and relative import paths change.

The former blocker #259 (Move bank tests to `backend/tests/bank`) is merged; all 14 files below currently exist at `backend/tests/bank/`.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/reconciliations/`:

- `reconciliation-balance.spec.ts`
- `reconciliation-bounds.e2e-spec.ts`
- `reconciliation-conflicts.spec.ts`
- `reconciliation-dtos.spec.ts`
- `reconciliation-eligibility.spec.ts`
- `reconciliation-lifecycle.e2e-spec.ts`
- `reconciliation-response.spec.ts`
- `reconciliation-ticks.e2e-spec.ts`
- `reconciliation.service.finish.spec.ts`
- `reconciliation.service.spec.ts`
- `reconciliation.service.tick.spec.ts`
- `reconciliations.access.e2e-spec.ts`
- `reconciliations.controller.spec.ts`
- `reconciliations.e2e-spec.ts`

Out of scope (stay where they are):

- `accounts/account-reconciliation-guard.spec.ts` and `accounts/account-reconciliation-locks.e2e-spec.ts`: already placed under `accounts/` by #279.
- Reconciliation helpers and doubles in `support/` (`reconciliation-e2e.ts`, `build-reconciliation-services.ts`, `reconciliation-service.helpers.ts`, `in-memory-reconciliation.query.ts`, `in-memory-reconciliation-repos.ts` and its spec): `support/` is not touched.
- Other root specs that merely mention reconciliation (transactions, transfers, accountant, ledger): they belong to their own concern.

If any listed file no longer exists, or a new spec matching this concern was added since, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If ambiguous, leave it at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames.
- Change only relative import specifiers and the module paths inside `jest.mock(...)` / `jest.requireActual(...)`. No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`. The specifiers present in these files are:
  - into the source: `'../../src/bank/…'` → `'../../../src/bank/…'` and `'../../src/core/…'` → `'../../../src/core/…'` (including `jest.mock` of `reconciliation.query.js`, `ledger.query.js`, `account-balances.query.js`, `provider-bills-summary.query.js` and `payment-generated.query.js`);
  - to the harness and doubles: `'./support/…'` → `'../support/…'` (e.g. `bank-e2e.js`, `build-bank-test-app.js`, `reconciliation-e2e.js`, `in-memory-*.js`, including the `jest.requireActual` paths);
  - to the shared fixture: `'./account.test-support.js'` → `'../account.test-support.js'`.
- There are no dynamic `import()` / `require()` calls in these files.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly; a path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Acceptance criteria

- The listed files live under `backend/tests/bank/reconciliations/`; no other file moved.
- `yarn test` reports the same number of test suites and tests as `main` just before the PR.
- `yarn coverage` percentages unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass; `dist/` contains no test files.
- `git diff -M --stat` shows only renames; hunks touch only `import` / `jest.mock` / `jest.requireActual` lines.

## Verification

- `docker-compose run ward_tests yarn coverage`
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build`

Responsible agent: **backend**.
