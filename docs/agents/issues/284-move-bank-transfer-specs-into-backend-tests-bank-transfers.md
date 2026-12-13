# Issue: Move Bank transfer specs into backend/tests/bank/transfers/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 18 transfer specs from the flat `backend/tests/bank/` folder into the `backend/tests/bank/transfers/` subfolder, so the specs of one concern sit together. The move is content-preserving: only directories, relative import paths and (where lint requires) import order change.

The prerequisite #259 (Move bank tests to `backend/tests/bank`) is merged: all 18 files exist today in `backend/tests/bank/`. Sibling children #279 (`accounts/`) and #280 (`account-types/`) are merged and are the reference for this move.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/transfers/`:

- `create-transfer.dto.spec.ts`
- `transfer-body.spec.ts`
- `transfer-conflicts.spec.ts`
- `transfer-counterpart.query.spec.ts`
- `transfer-description.spec.ts`
- `transfer-destination.resolver.spec.ts`
- `transfer-locks.delete.e2e-spec.ts`
- `transfer-locks.e2e-spec.ts`
- `transfer-locks.spec.ts`
- `transfer-pair.writer.delete.spec.ts`
- `transfer-pair.writer.spec.ts`
- `transfer-pair.writer.update-concurrency.spec.ts`
- `transfer.service.spec.ts`
- `transfer.writer.spec.ts`
- `transfers.controller.spec.ts`
- `transfers.e2e-spec.ts`
- `transfers.owner-matrix.e2e-spec.ts`
- `transfers.rejections.e2e-spec.ts`

### Out of scope (pinned by #277)

These look similar by name but belong to other concern folders and must **not** move here:

- `counterpart-transaction.resolver.spec.ts`, `link-transfer-dtos.spec.ts`, `transfer-link.writer*.spec.ts`, `transfer-links.*` go to `transfer-links/` (separate child issue).
- `bill-payment-transfers.e2e-spec.ts` goes to `bills/` (it drives the bill-payment route).
- `transaction.service.linked-transfer.spec.ts` goes to `transactions/`.

If any listed file no longer exists, or a new transfer spec was added since, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If ambiguous, leave it at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames.
- Change only relative import specifiers, the module paths inside `jest.mock(...)` / `jest.requireActual(...)`, and import order where `import/order` requires it. No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`:
  - into the source: `'../../src/bank/ledger.query.js'` → `'../../../src/bank/ledger.query.js'` (same for `src/core/…`);
  - to the harness and doubles: `'./support/bank-e2e.js'` → `'../support/bank-e2e.js'`;
  - to the shared fixtures: `'./account.test-support.js'` → `'../account.test-support.js'`, `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Former sibling imports (`./support/…`, `./account.test-support.js`) become parent imports after the move, so `import/order` may require them to sort after the `src/` imports. Reorder those import lines as lint demands (as done in #280), in a separate commit from the move so the rename diff stays readable.
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly; a path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Acceptance criteria

- The listed files live under `backend/tests/bank/transfers/`; no other file moved.
- `yarn test` reports the same number of test suites and tests as `main` just before the PR.
- `yarn coverage` percentages unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass; `dist/` contains no test files.
- `git diff -M --stat` shows only renames; hunks touch only `import` / `jest.mock` / `jest.requireActual` lines (including reordered import lines).

## Verification

- `docker-compose run ward_tests yarn coverage`
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build`

Responsible agent: **backend**.
