# Issue: Move Bank provider-bill specs into backend/tests/bank/provider-bills/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 7 provider-bill specs from the flat `backend/tests/bank/` folder into the `backend/tests/bank/provider-bills/` subfolder, so the specs of one concern sit together. The move is content-preserving: only directories and relative import paths change.

Depended on #259 (Move bank tests to `backend/tests/bank`), which is now merged: all 7 files below are present in `backend/tests/bank/`. This issue follows the same pattern as #279 (accounts), which is already done.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/provider-bills/`:

- `provider-bill-dtos.spec.ts`
- `provider-bill.resolver.spec.ts`
- `provider-bill.schedule.spec.ts`
- `provider-bills-summary.query.spec.ts`
- `provider-bills.e2e-spec.ts`
- `provider-bills.not-found.e2e-spec.ts`
- `provider-bills.update.e2e-spec.ts`

If any of these files no longer exists, or a new spec matching this concern was added since, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If ambiguous, leave it at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames.
- Change only relative import specifiers and the module paths inside `jest.mock(...)` / `jest.requireActual(...)`. No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`:
  - into the source: `'../../src/bank/ledger.query.js'` → `'../../../src/bank/ledger.query.js'` (same for `src/core/…`);
  - to the harness and doubles: `'./support/bank-e2e.js'` → `'../support/bank-e2e.js'`;
  - to the shared fixtures: `'./account.test-support.js'` → `'../account.test-support.js'`, `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly; a path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Current import shape (verified)

- `provider-bill.schedule.spec.ts`, `provider-bills-summary.query.spec.ts`, `provider-bill-dtos.spec.ts`: import only from `../../src/…`.
- `provider-bill.resolver.spec.ts`: imports `./account.test-support.js`, `./support/in-memory-bank-repos.js`, and `../../src/…`.
- `provider-bills.e2e-spec.ts`, `provider-bills.not-found.e2e-spec.ts`, `provider-bills.update.e2e-spec.ts`: import `./support/*.js` and use three `jest.mock('../../src/bank/….js', () => jest.requireActual('./support/in-memory-….js'))` lines each (ledger, account-balances, provider-bills-summary). Both the mocked path and the `requireActual` path must gain one `../`.

Out of scope: `provider-expense-account*` specs (account types, #280) and `bill*` specs (#281).

## Acceptance criteria

- The listed files live under `backend/tests/bank/provider-bills/`; no other file moved.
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
