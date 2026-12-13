# Move Bank transaction specs into backend/tests/bank/transactions/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 16 transaction specs from the flat `backend/tests/bank/` folder into the `backend/tests/bank/transactions/` subfolder, so the specs of one concern sit together. The move is content-preserving: only directories and relative import paths change.

The flat layout this issue starts from was created by #259 (Move bank tests to `backend/tests/bank`), which is merged; the sibling moves #279 (accounts) and #280 (account-types) are merged too and follow the same rules.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/transactions/`:

- `ledger.query.spec.ts`
- `payment-generated.query.spec.ts`
- `transaction-dtos.spec.ts`
- `transaction-locks.concurrency.e2e-spec.ts`
- `transaction-locks.e2e-spec.ts`
- `transaction-response.spec.ts`
- `transaction.service.ledger.spec.ts`
- `transaction.service.linked-transfer.spec.ts`
- `transaction.service.update-locks.spec.ts`
- `transaction.service.update.spec.ts`
- `transaction.service.write.spec.ts`
- `transaction.writer.spec.ts`
- `transactions.controller.spec.ts`
- `transactions.e2e-spec.ts`
- `transactions.ledger.e2e-spec.ts`
- `transactions.not-found.e2e-spec.ts`

All 16 files exist in `backend/tests/bank/` as of `main` at the time of refinement. Specs that look related but belong elsewhere per #277: `ledger-date.spec.ts` stays at the root, `counterpart-transaction.resolver.spec.ts` belongs to transfer-links (#285), `accountant.transactions.e2e-spec.ts` belongs to accountant (#287); do not move them here.

If any of these files no longer exists, or a new spec matching this concern was added since, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If ambiguous, leave it at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames.
- Change only relative import specifiers and the module paths inside `jest.mock(...)` / `jest.requireActual(...)`. No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`:
  - into the source: `'../../src/bank/ledger.query.js'` → `'../../../src/bank/ledger.query.js'` (same for `src/core/…`);
  - to the harness and doubles: `'./support/<file>.js'` → `'../support/<file>.js'` (e.g. `in-memory-ledger.query.js`, `transactions-e2e.js`, `build-bank-test-app.js`);
  - to the shared fixtures: `'./account.test-support.js'` → `'../account.test-support.js'`, `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly; a path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Acceptance criteria

- The listed files live under `backend/tests/bank/transactions/`; no other file moved.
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
