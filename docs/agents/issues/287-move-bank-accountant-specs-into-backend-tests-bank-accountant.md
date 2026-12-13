# Issue: Move Bank accountant specs into backend/tests/bank/accountant/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 7 accountant specs from the flat `backend/tests/bank/` folder into the `backend/tests/bank/accountant/` subfolder, so the specs of one concern sit together. The move is content-preserving: only directories and relative import paths change.

Was blocked by #259 (Move bank tests to `backend/tests/bank`), which is now merged; the files already live in `backend/tests/bank/`. Sibling moves #279, #280, #281 and #282 are merged and follow the same recipe.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/accountant/`:

- `accountant-charges.query.spec.ts`
- `accountant-dtos.spec.ts`
- `accountant.controller.spec.ts`
- `accountant.mark.e2e-spec.ts`
- `accountant.preview.e2e-spec.ts`
- `accountant.service.spec.ts`
- `accountant.transactions.e2e-spec.ts`

All 7 files exist on `main` as of this refinement. Other specs that merely mention the accountant (e.g. `ledger.query.spec.ts`, `org-roles.e2e-spec.ts`, `transactions.e2e-spec.ts`, `bank-module.loader.spec.ts`) are named after other units and stay where they are. If any listed file no longer exists, or a new spec matching this concern was added since, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If ambiguous, leave it at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames.
- Change only relative import specifiers and the module paths inside `jest.mock(...)` / `jest.requireActual(...)`. No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`:
  - into the source: `'../../src/bank/accountant.service.js'` → `'../../../src/bank/accountant.service.js'` (same for `src/bank/dto/…` and `src/core/…`);
  - mocks: `jest.mock('../../src/bank/ledger.query.js', …)` → `jest.mock('../../../src/bank/ledger.query.js', …)` (all 7 mocked query modules, in each of the 3 e2e specs);
  - to the harness and doubles: `'./support/bank-e2e.js'` → `'../support/bank-e2e.js'`, including every `jest.requireActual('./support/in-memory-*.query.js')`;
  - to the shared fixtures: `'./account.test-support.js'` → `'../account.test-support.js'`, `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly; a path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Acceptance criteria

- The listed files live under `backend/tests/bank/accountant/`; no other file moved.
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
