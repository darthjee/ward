# Backend Plan: Move Bank transfer specs into backend/tests/bank/transfers/

Main plan: [plan.md](plan.md)

## Overview
Move the 18 transfer specs listed in the issue from `backend/tests/bank/` to
`backend/tests/bank/transfers/` with `git mv`, add exactly one `../` to every relative specifier
(imports, `jest.mock`, `jest.requireActual`), then reorder imports where `import/order` requires
it in a separate commit. Same approach as the merged siblings #279 (`accounts/`) and #280
(`account-types/`).

## Context
- All 18 files exist at `backend/tests/bank/`; no other transfer spec at the root needs placing.
  The similarly named files (`counterpart-transaction.resolver.spec.ts`,
  `link-transfer-dtos.spec.ts`, `transfer-link.writer*.spec.ts`, `transfer-links.*`,
  `bill-payment-transfers.e2e-spec.ts`, `transaction.service.linked-transfer.spec.ts`) are out of
  scope and stay at the root.
- No file outside the 18 imports any of them, and none of the 18 imports another spec. Their only
  relative targets are `../../src/{bank,core}/...`, `./support/...`, `./account.test-support.js`
  and `./bank-controllers.test-support.js`, so every specifier changes and none stays `./`.
- `jest.config.mjs` (`roots: ['src','tests']`, `testRegex` on `.spec`/`.e2e-spec`),
  `tsconfig.json` (`tests/**/*.ts`), `tsconfig.build.json` (`src/**` only) and the `lint` script
  (`eslint src tests`) already pick up subfolders. No config change is needed.
- `import/order` (`backend/eslint.config.mjs`) uses groups
  `builtin, external, internal, [parent, sibling, index]`, alphabetized, with
  `newlines-between: never`. After the move every relative import is a parent import, and
  `'../../../src/...'` sorts before `'../account.test-support.js'` <
  `'../bank-controllers.test-support.js'` < `'../support/...'`. Reference result:
  `backend/tests/bank/accounts/accounts.controller.spec.ts`.

## Implementation Steps

### Step 1 — Move the specs and rewrite relative specifiers
1. `mkdir -p backend/tests/bank/transfers` and `git mv` each of the 18 files listed in the issue
   into it (no renames).
2. In each moved file, add exactly one `../` to every relative specifier, keeping the `.js`
   extension:
   - `'../../src/bank/...'` / `'../../src/core/...'` -> `'../../../src/...'`
   - `'./support/...'` -> `'../support/...'`
   - `'./account.test-support.js'` -> `'../account.test-support.js'`
   - `'./bank-controllers.test-support.js'` -> `'../bank-controllers.test-support.js'`
3. Update the `jest.mock` / `jest.requireActual` paths together with the imports. Five e2e specs
   each have 6 mocks (`ledger.query`, `payment-generated.query`, `account-balances.query`,
   `reconciliation.query`, `provider-bills-summary.query`, `transfer-counterpart.query`) whose
   `jest.requireActual` targets are `./support/in-memory-*.js`:
   `transfer-locks.delete.e2e-spec.ts` (lines 8-13), `transfer-locks.e2e-spec.ts` (11-16),
   `transfers.e2e-spec.ts` (11-16), `transfers.owner-matrix.e2e-spec.ts` (15-20),
   `transfers.rejections.e2e-spec.ts` (17-22). Review each changed mock line: a path resolving to
   a different existing file would silently swap the mock.
4. Do not change `describe`/`it`/`expect`, fixtures or comments (the comments mentioning other
   transfer specs stay as they are). Do not touch `support/`, root files, `jest.config.mjs`,
   `tsconfig*.json` or `eslint.config.mjs`.
5. Commit (move + specifier rewrite), e.g.
   `test(backend): Move transfer specs into tests/bank/transfers (issue #284)`.

### Step 2 — Reorder imports for import/order, then verify
1. Run `docker-compose run ward_tests yarn lint`. In each moved spec that imported siblings
   (`transfer-counterpart.query`, `transfer-destination.resolver`, `transfer-locks.spec`,
   `transfer-pair.writer*`, `transfer.service`, `transfer.writer`, `transfers.controller`, and the
   e2e specs), move the `../../../src/...` imports above the `../account.test-support.js` /
   `../bank-controllers.test-support.js` / `../support/...` imports, alphabetized as the rule
   demands (`yarn lint --fix` through docker-compose is acceptable if it only reorders). The four
   specs with only `src/` imports (`create-transfer.dto`, `transfer-body`, `transfer-conflicts`,
   `transfer-description`) need no reorder. `jest.mock` lines are not covered by the rule.
2. Commit separately, e.g.
   `test(backend): Reorder imports in moved transfer specs for import/order (issue #284)`.
3. Verify against the acceptance criteria: same suite/test counts as `main` and unchanged coverage
   (`yarn coverage`), `yarn lint`, `yarn typecheck` and `yarn build` pass, `dist/` has no test
   files, and `git diff -M --stat main` shows only renames with hunks limited to
   `import`/`jest.mock`/`jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/{create-transfer.dto,transfer-body,transfer-conflicts,transfer-counterpart.query,transfer-description,transfer-destination.resolver,transfer-locks,transfer-pair.writer.delete,transfer-pair.writer,transfer-pair.writer.update-concurrency,transfer.service,transfer.writer,transfers.controller}.spec.ts`
  -> `backend/tests/bank/transfers/` — moved; relative specifiers gain one `../`; imports reordered
  where lint requires.
- `backend/tests/bank/{transfer-locks.delete,transfer-locks,transfers,transfers.owner-matrix,transfers.rejections}.e2e-spec.ts`
  -> `backend/tests/bank/transfers/` — moved; imports, `jest.mock` and `jest.requireActual`
  paths gain one `../`; imports reordered where lint requires.

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend_integration` only runs `*.integration-spec.ts` and is unaffected.

## Notes
- Record the `yarn test` suite/test counts on `main` before the move, to compare afterwards.
- No new endpoint, auth or input change: no `security` or `cache` review needed.
- The sibling #281 (`bills/`) is in progress on its own branch and also touches
  `backend/tests/bank/`; its files do not overlap with these 18, so only trivial merge friction
  is expected.
