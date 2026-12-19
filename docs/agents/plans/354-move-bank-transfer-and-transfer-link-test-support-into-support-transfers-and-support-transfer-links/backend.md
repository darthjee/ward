# Backend Plan: Move Bank transfer and transfer-link test support into support/transfers and support/transfer-links

Main plan: [plan.md](plan.md)

## Overview
A pure file move inside `backend/tests/bank/support/`: `git mv` six helpers, fix their relative imports, and fix the imports in the 14 specs that use them.

## Context
Part of Epic #348, following the same pattern as #349 to #352.

**Precondition: #353 must be merged into `main` and merged into this branch.** When this plan was written #353 was still open, so `build-transaction-writers.ts` and `transaction-service-setup.ts` were still at the `support/` root. Before starting, check that `backend/tests/bank/support/transactions/build-transaction-writers.ts` exists. If it does not, stop and report the blocker; do not move #353's files here.

## Implementation Steps

### Step 1 — Move the helpers and update the imports

1. From `backend/tests/bank/support/`, `git mv` into `transfers/`: `build-transfer-pair.ts`, `transfer-locks-e2e.ts`, `transfer-pair.helpers.ts`, `transfers-e2e.ts`; and into `transfer-links/`: `build-transfer-link.ts`, `transfer-links-e2e.ts`.
2. In the moved files, change every `'../../../src/…'` to `'../../../../src/…'`, and the remaining relative imports as follows:

   | File | Imports after the move |
   |------|------------------------|
   | `transfers/build-transfer-pair.ts` | `'../transactions/build-transaction-writers.js'`, `'../in-memory-payment-generated.query.js'`, `'../in-memory-transfer-counterpart.query.js'`, `'../reconciliations/build-reconciliation-services.js'` |
   | `transfers/transfer-locks-e2e.ts` | `'../build-bank-test-app.js'`, `'../in-memory-bank-repos.js'`, `'../lock-states-e2e.js'`, `'../reconciliations/reconciliation-e2e.js'` |
   | `transfers/transfer-pair.helpers.ts` | `'./build-transfer-pair.js'` (unchanged) |
   | `transfers/transfers-e2e.ts` | `'../bank-e2e.js'`, `'../build-bank-test-app.js'`, `'../in-memory-bank-repos.js'` |
   | `transfer-links/build-transfer-link.ts` | `'../in-memory-payment-generated.query.js'`, `'../in-memory-transfer-counterpart.query.js'`, `'../reconciliations/build-reconciliation-services.js'` |
   | `transfer-links/transfer-links-e2e.ts` | `'../bank-e2e.js'`, `'../build-bank-test-app.js'`, `'../in-memory-bank-repos.js'`, `'../transfers/transfers-e2e.js'` |

3. In the 14 specs listed below, insert `transfers/` or `transfer-links/` after `support/` in the imports of the moved files. `transfer-links.e2e-spec.ts` and `transfer-links.rejections.e2e-spec.ts` import from both folders.
4. Leave every `jest.mock` / `jest.requireActual('…/support/in-memory-….js')` path as it is: none of them points to a moved file.
5. Reorder imports where `import/order` requires it, for example with `docker-compose run --rm ward_tests yarn lint_fix`, then check that the diff touches no other file. Expect:
   - In the moved files, the `'../../../../src/…'` imports move above the `'../…'` ones.
   - `transfer-pair.writer.delete.spec.ts`, `transfer-pair.writer.update-concurrency.spec.ts` and `transfer-link.writer.spec.ts`: the builder import moves below `in-memory-where.js`.
   - `transaction.service.linked-transfer.spec.ts`: the builder import moves below `support/transactions/transaction-service-setup.js`.

### Step 2 — Verify

1. Search `backend/tests/` for the six old paths (`support/build-transfer-…`, `support/transfer-locks-e2e`, `support/transfer-links-e2e`, `support/transfer-pair.helpers`, `support/transfers-e2e`); there must be no match.
2. Run the commands in [CI Checks](#ci-checks). Compare suite counts, test counts and coverage percentages with `main`; they must be identical.
3. Check with `git diff -M --stat origin/main -- backend` that the six files appear as renames, and that the diff holds only path updates and import reordering.

## Files to Change

Moved, with paths updated:

- `backend/tests/bank/support/build-transfer-pair.ts` — to `support/transfers/`
- `backend/tests/bank/support/transfer-locks-e2e.ts` — to `support/transfers/`
- `backend/tests/bank/support/transfer-pair.helpers.ts` — to `support/transfers/`
- `backend/tests/bank/support/transfers-e2e.ts` — to `support/transfers/`
- `backend/tests/bank/support/build-transfer-link.ts` — to `support/transfer-links/`
- `backend/tests/bank/support/transfer-links-e2e.ts` — to `support/transfer-links/`

Import paths only, under `backend/tests/bank/`:

- `transactions/transaction.service/transaction.service.linked-transfer.spec.ts` — `build-transfer-pair`
- `transfer-links/transfer-link.writer/transfer-link.writer.spec.ts` — `build-transfer-link`
- `transfer-links/transfer-link.writer/transfer-link.writer.unlink.spec.ts` — `build-transfer-link`
- `transfer-links/transfer-links.e2e-spec.ts` — `transfer-links-e2e`, `transfers-e2e`
- `transfer-links/transfer-links.owner-matrix.e2e-spec.ts` — `transfer-links-e2e`
- `transfer-links/transfer-links.rejections.e2e-spec.ts` — `transfer-links-e2e`, `transfers-e2e`
- `transfers/transfer-locks/transfer-locks.delete.e2e-spec.ts` — `transfer-locks-e2e`
- `transfers/transfer-locks/transfer-locks.e2e-spec.ts` — `transfer-locks-e2e`
- `transfers/transfer-pair.writer/transfer-pair.writer.delete.spec.ts` — `build-transfer-pair`, `transfer-pair.helpers`
- `transfers/transfer-pair.writer/transfer-pair.writer.spec.ts` — `build-transfer-pair`, `transfer-pair.helpers`
- `transfers/transfer-pair.writer/transfer-pair.writer.update-concurrency.spec.ts` — `build-transfer-pair`, `transfer-pair.helpers`
- `transfers/transfers.e2e-spec.ts` — `transfers-e2e`
- `transfers/transfers.owner-matrix.e2e-spec.ts` — `transfers-e2e`
- `transfers/transfers.rejections.e2e-spec.ts` — `transfers-e2e`

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- The issue's 16 importers are these 14 specs plus `transfer-links-e2e.ts` and `transfer-pair.helpers.ts`, which are themselves moved. Repeat the search after merging `main`, in case an importer or a matching helper was added.
- Merging #353 also touches `build-transfer-pair.ts` and `transaction.service.linked-transfer.spec.ts`, so start the move only after merging it, to avoid conflicts.
- `docs/agents/modules/bank.md` already describes the `support/<concern>/` placement rule, so no docs change is needed.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.
