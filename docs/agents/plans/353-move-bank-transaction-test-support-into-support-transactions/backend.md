# Backend Plan: Move Bank transaction test support into support/transactions

Main plan: [plan.md](plan.md)

## Overview
Four `git mv`s, the path updates they require, and the import reordering ESLint asks for. It follows the same shape as #349 to #352.

## Context
Part of Epic #348. The blocking sub-issue #352 is merged. The importer list in the issue was checked against the code and is complete: 12 files outside the moved set, plus `transaction-service-setup.ts`, which moves too.

## Implementation Steps

### Step 1 — Move the files and update the paths

Before changing anything, record the suite and test counts and the coverage percentages of `yarn coverage` and `yarn test:integration`, to compare in Step 2.

From `backend/tests/bank/support/`, create `transactions/` and `git mv` into it `build-transaction-writers.ts`, `transaction-locks-e2e.ts`, `transaction-service-setup.ts` and `transactions-e2e.ts`.

In the moved files:

- `'../../../src/…'` becomes `'../../../../src/…'`.
- `'../account.test-support.js'` becomes `'../../account.test-support.js'`.
- `'./build-bank-test-app.js'`, `'./lock-states-e2e.js'`, `'./in-memory-*.js'` and `'./reconciliations/reconciliation-e2e.js'` get `'../'` instead of `'./'`.
- `'./build-transaction-writers.js'`, in `transaction-service-setup.ts`, stays as it is.

In the importers:

- `bank/support/build-transfer-pair.ts`: `'./build-transaction-writers.js'` becomes `'./transactions/build-transaction-writers.js'`.
- `bank/transactions/**`: insert `transactions/` after `support/`.

Then fix the import order. A plain path rewrite leaves `import/order` errors in exactly these four files, all resolved by `yarn lint_fix`:

- `support/build-transfer-pair.ts`: the `./transactions/…` import goes after `./reconciliations/…`.
- `support/transactions/transaction-locks-e2e.ts`: the `BillPayment` import goes before `../build-bank-test-app.js`.
- `support/transactions/transaction-service-setup.ts`: `./build-transaction-writers.js` goes first among the relative imports, and `ownerNotFound` (`core/validation/parse-id.js`) goes right after the other `src/` imports, before `../../account.test-support.js`.
- `transactions/transaction.writer.spec.ts`: the `../support/transactions/…` import goes last, after `../support/reconciliations/…`.

### Step 2 — Verify

- Run every command in CI Checks. Suite counts, test counts and coverage percentages must equal the Step 1 baseline.
- Check that no old path remains. This must print nothing:
  `grep -rnE "support/(build-transaction-writers|transaction-locks-e2e|transaction-service-setup|transactions-e2e)" backend/tests`
- Check with `git diff -M main --stat -- backend` that the four files show as renames and that only the files below changed, with import lines as the only edits.

## Files to Change

Paths are relative to `backend/tests/bank/`.

Moved, with their own imports updated:

- `support/build-transaction-writers.ts` to `support/transactions/build-transaction-writers.ts`
- `support/transaction-locks-e2e.ts` to `support/transactions/transaction-locks-e2e.ts`
- `support/transaction-service-setup.ts` to `support/transactions/transaction-service-setup.ts`
- `support/transactions-e2e.ts` to `support/transactions/transactions-e2e.ts`

Import path updated:

- `support/build-transfer-pair.ts`
- `transactions/transaction-locks.concurrency.e2e-spec.ts`
- `transactions/transaction-locks.e2e-spec.ts`
- `transactions/transaction.service/transaction.service.ledger.spec.ts`
- `transactions/transaction.service/transaction.service.linked-transfer.spec.ts`
- `transactions/transaction.service/transaction.service.update-locks.spec.ts`
- `transactions/transaction.service/transaction.service.update.spec.ts`
- `transactions/transaction.service/transaction.service.write.spec.ts`
- `transactions/transaction.writer.spec.ts`
- `transactions/transactions.e2e-spec.ts`
- `transactions/transactions.ledger.e2e-spec.ts`
- `transactions/transactions.not-found.e2e-spec.ts`

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- The path rewrite and import order were dry-run on a scratch copy during planning: lint (after `lint_fix`) and typecheck passed. Coverage, integration tests and build were not run.
- `backend/node_modules` was not present in the checkout during planning; if `yarn lint` reports `eslint: not found`, run `yarn install --frozen-lockfile` through `docker-compose run` first.
- `lock-states-e2e.ts` and the `in-memory-*` doubles stay at the `support/` root (the doubles move in #355), and so does `build-transfer-pair.ts` (moves in #354).
- No change to `backend/src/`, to the Jest, TypeScript or ESLint configuration, or to the docs: `docs/agents/modules/bank.md` already describes `support/transactions/`.
