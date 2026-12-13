# Issue: Move Bank bill specs into backend/tests/bank/bills/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 15 bill specs from the flat `backend/tests/bank/` folder into a new `backend/tests/bank/bills/` subfolder, so the specs of one concern sit together. The move keeps file contents the same. Only file locations, relative import specifiers and, where lint requires it, the order of import lines change.

#259 (Move bank tests to `backend/tests/bank`) is merged, so this issue starts from the current `main` layout. #279 (accounts, PR #291) did the same kind of move first and is the pattern to follow.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/bills/` (matches the `bills/` group of #277):

- `bill-conflicts.spec.ts`
- `bill-history.spec.ts`
- `bill-payment-transfers.e2e-spec.ts`
- `bill-payment-undo-locks.e2e-spec.ts`
- `bill-payment.writer.spec.ts`
- `bill-payment.writer.undo-locks.spec.ts`
- `bill-payments.history.e2e-spec.ts`
- `bill-payments.pay-races.e2e-spec.ts`
- `bill-payments.pay.e2e-spec.ts`
- `bill-payments.per-bill.e2e-spec.ts`
- `bill-payments.undo.e2e-spec.ts`
- `bills.crud.e2e-spec.ts`
- `bills.not-found.e2e-spec.ts`
- `bills.races.e2e-spec.ts`
- `bills.update.e2e-spec.ts`

All 15 exist on `main` today. The `provider-bill*` specs are **out of scope**: they belong to the separate `provider-bills/` group of #277. If a new spec for this concern appears before implementation, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If that is unclear, leave the spec at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames. As in #291, commit the pure rename first and the specifier rewrite separately.
- Change only relative import specifiers and the module paths inside `jest.mock(...)` / `jest.requireActual(...)`, plus reordering import lines where `import/order` requires it (see below). No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`:
  - into the source: `'../../src/bank/ledger.query.js'` → `'../../../src/bank/ledger.query.js'` (same for `src/core/…`);
  - to the harness and doubles: `'./support/bank-e2e.js'` → `'../support/bank-e2e.js'`;
  - to the shared fixtures: `'./account.test-support.js'` → `'../account.test-support.js'`.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly. A path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- After the move, imports that were siblings (`./support/…`, `./account.test-support.js`) become parent imports (`../…`). ESLint `import/order` may then require them to sort after the `src/` imports. Reorder only those import lines, in a separate commit, as #291 did.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Acceptance criteria

- The 15 listed files live under `backend/tests/bank/bills/`; no other file moved.
- `yarn test` reports the same number of test suites and tests as `main` just before the PR.
- `yarn coverage` percentages unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass; `dist/` contains no test files.
- `git diff -M --stat` shows only renames; hunks touch only `import` / `jest.mock` / `jest.requireActual` lines (specifier changes or reordering).

## Verification

- `docker-compose run ward_tests yarn coverage`
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build`

Responsible agent: **backend**.
