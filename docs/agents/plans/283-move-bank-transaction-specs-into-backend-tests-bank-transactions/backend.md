# Backend Plan: Move Bank transaction specs into backend/tests/bank/transactions/

Main plan: [plan.md](plan.md)

## Overview
Move the 16 transaction specs listed in the issue into a new `backend/tests/bank/transactions/` subfolder with `git mv`, then add exactly one `../` to every relative specifier in them (imports, `jest.mock`, `jest.requireActual`). Same pattern as #279 (`accounts/`) and #280 (`account-types/`), both merged.

## Context
- Part of Epic #277. The flat layout comes from #259.
- All 16 files exist in `backend/tests/bank/`, and `transactions/` does not exist yet.
- No config needs to change. `jest.config.mjs` uses `roots: ['src', 'tests']` with a recursive `testRegex`, and its `moduleNameMapper` `'^(\\.{1,2}/.*)\\.js$'` handles `../../../`. `tsconfig.json` includes `tests/**/*.ts`, `tsconfig.build.json` only includes `src/**`, and lint runs `eslint src tests`.
- Every relative specifier in the 16 files starts with `'../../src/` or `'./`, and all of them end in `.js`. None of them uses `__dirname`, `import.meta`, `path.join`, `require(` or a dynamic `import(`, and no spec imports another spec.

## Implementation Steps

### Step 1 — Move the files and rewrite relative specifiers
1. `mkdir backend/tests/bank/transactions`, then `git mv` each of the 16 files into it:
   `ledger.query.spec.ts`, `payment-generated.query.spec.ts`, `transaction-dtos.spec.ts`, `transaction-locks.concurrency.e2e-spec.ts`, `transaction-locks.e2e-spec.ts`, `transaction-response.spec.ts`, `transaction.service.ledger.spec.ts`, `transaction.service.linked-transfer.spec.ts`, `transaction.service.update-locks.spec.ts`, `transaction.service.update.spec.ts`, `transaction.service.write.spec.ts`, `transaction.writer.spec.ts`, `transactions.controller.spec.ts`, `transactions.e2e-spec.ts`, `transactions.ledger.e2e-spec.ts`, `transactions.not-found.e2e-spec.ts`.
2. In the moved files only, rewrite the specifiers:
   - `'../../src/…'` → `'../../../src/…'` (covers both `src/bank/…` and `src/core/…`)
   - `'./support/…'` → `'../support/…'`
   - `'./account.test-support.js'` → `'../account.test-support.js'`
   - `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`

   A mechanical replace works: replace `'../../src/` with `'../../../src/`, and `'./` with `'../`. Each specifier gets exactly one of these changes.
3. Review every `jest.mock` / `jest.requireActual` line in the five e2e specs (`transaction-locks.e2e`, `transaction-locks.concurrency.e2e`, `transactions.e2e`, `transactions.ledger.e2e`, `transactions.not-found.e2e`):
   - Each file has 6 mock lines, for the `ledger`, `payment-generated`, `account-balances`, `reconciliation`, `provider-bills-summary` and `transfer-counterpart` queries.
   - Both specifiers on each line must gain one `../`.
   - `in-memory-ledger.query.js` appears twice in each file, because it also stands in for `account-balances`.
   - If a mock path resolves to a different existing file, the mock is swapped silently. Check that each mock still points at `src/bank/<x>.query.js` and `support/in-memory-<y>.query.js`.

### Step 2 — Fix import order and verify
1. Run lint. ESLint `import/order` groups parent and sibling imports together and sorts them alphabetically. After the move, the old `./account.test-support.js` and `./support/...` imports become `../...` and must sort after the `../../../src/...` imports. In #280 this took a follow-up commit, so expect it here too. Use `yarn lint_fix`, or reorder by hand, and touch only import lines.
2. Run the test, coverage, typecheck and build commands below. Then compare the suite count and test count with `main` from just before the PR, and check that coverage is unchanged.
3. Check that `git diff -M --stat main` shows only the 16 renames, and that every hunk touches only `import`, `jest.mock` or `jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/<16 files>` → `backend/tests/bank/transactions/<same names>`: move them and rewrite their relative specifiers.
- Nothing else changes. Leave `support/`, the root fixtures, `jest.config.mjs`, `tsconfig*.json` and `eslint.config.mjs` alone. If any of them seems to need a change, the mapping is wrong.

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`). `dist/` must contain no test files.

## Notes
- **Root specs that stay where they are:**
  - Excluded by the issue: `ledger-date.spec.ts`, `counterpart-transaction.resolver.spec.ts` (#285) and `accountant.transactions.e2e-spec.ts` (#287).
  - Other transaction-adjacent specs: `create-transfer.dto.spec.ts`, `link-transfer-dtos.spec.ts`, `transfer-counterpart.query.spec.ts` and the `transfer*` / `transfers*` specs. Their units under test are transfer or transfer-link sources, so #277's placement rule sends them to the transfers / transfer-links sub-issues, not here.
  - Shared helper specs: `pagination`, `currency`, `occurrences`, `bank-helpers`, `bank-small-helpers`.

  Do not move any of these.
- `reconciliation-lifecycle.e2e-spec.ts:148` stays in the root, and a comment there names `transaction-locks.e2e-spec.ts` by filename only. Leave it unchanged: the issue forbids comment changes, and the filename is still correct.
- Some comments inside the moved specs name sibling spec files. Those files move too, so the comments stay valid.
