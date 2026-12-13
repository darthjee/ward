# Move Bank account-type specs into backend/tests/bank/account-types/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 18 account-type specs from the flat `backend/tests/bank/` folder into the `backend/tests/bank/account-types/` subfolder, so the specs of one concern sit together. The move is content-preserving: only directories and relative import paths change.

#259 (Move bank tests to `backend/tests/bank`) is merged, so the files already live in the flat `backend/tests/bank/` folder. #279 (accounts) is the merged precedent for the same kind of move and the same `../` import rewrites. Every listed spec targets a unit in `backend/src/bank/account-types/` (or the e2e route that drives one).

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/account-types/`:

- `account-type.registry.spec.ts`
- `debt-account.handler.spec.ts`
- `debt-account.handler.update.spec.ts`
- `debt-accounts.e2e-spec.ts`
- `debt-accounts.validation.e2e-spec.ts`
- `investment-account.handler.spec.ts`
- `investment-accounts.e2e-spec.ts`
- `investment-accounts.validation.e2e-spec.ts`
- `investment-details.spec.ts`
- `provider-expense-account.handler.spec.ts`
- `provider-expense-accounts.bills-summary.e2e-spec.ts`
- `provider-expense-accounts.e2e-spec.ts`
- `provider-expense-accounts.schedule.e2e-spec.ts`
- `provider-expense-accounts.validation.e2e-spec.ts`
- `provider-expense-details.spec.ts`
- `rate.spec.ts`
- `schedule-fields.e2e-spec.ts`
- `schedule-fields.spec.ts`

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

## Acceptance criteria

- The listed files live under `backend/tests/bank/account-types/`; no other file moved.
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
