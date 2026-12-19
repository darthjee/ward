# Backend Plan: Move Bank reconciliation test support into support/reconciliations

Main plan: [plan.md](plan.md)

## Overview
Relocate 4 test helpers with `git mv`, then fix the relative paths inside them and in their 19 other importers.

## Context
Part of Epic #348. The account, account-type, bill, provider-bill, calendar and accountant helpers already moved (#349, #350, #351); follow the same shape as `support/calendar/calendar-e2e.ts`. The in-memory doubles stay at the `support/` root until #355.

All paths below are relative to `backend/tests/bank/`. Keep the `.js` extension on every path. The diff may contain only renames, path updates and import reordering.

## Implementation Steps

### Step 1 — Move the files and fix their own imports
Check `support/` for any matching reconciliation helper added since the issue was written (none when this plan was written; the `in-memory-reconciliation*` files are doubles and stay). Then `git mv` these into `support/reconciliations/`:

- `build-reconciliation-services.ts`
- `reconciliation-e2e.ts`
- `reconciliation-seed.ts`
- `reconciliation-service.helpers.ts`

Inside them:

| Old path | New path |
|----------|----------|
| `'../../../src/…'` | `'../../../../src/…'` |
| `'../account.test-support.js'` | `'../../account.test-support.js'` |
| `'./in-memory-….js'` | `'../in-memory-….js'` |
| `'./bank-e2e.js'`, `'./build-bank-test-app.js'` | `'../bank-e2e.js'`, `'../build-bank-test-app.js'` |
| `'./build-reconciliation-services.js'` (in `reconciliation-service.helpers.ts`) | unchanged |

Expected import order after the change: `./` first, then `../../../../src/…`, then `../../account.test-support.js`, then `../…`. So the `in-memory-…` imports move to the end in `build-reconciliation-services.ts` and `reconciliation-service.helpers.ts`.

### Step 2 — Update the importers and verify
Add the `reconciliations/` folder to each path:

- Specs in a concern folder: `'../support/reconciliations/…'`.
- Specs in `reconciliations/reconciliation.service/`: `'../../support/reconciliations/…'`.
- Files at the `support/` root: `'./reconciliations/…'`.

The new folder sorts after `in-memory-…` and `build-…`, so `import/order` needs the import lines reordered in `transactions/transaction.writer.spec.ts`, `support/build-transfer-link.ts`, `support/build-transfer-pair.ts`, `reconciliation.service.spec.ts` and `reconciliation.service.tick.spec.ts`. The others should keep their order; ESLint is the judge.

Then:

1. Grep `backend/` for the four file names and confirm that every hit uses the new folder.
2. Run all the commands in "CI Checks". Compare suite counts, test counts and coverage percentages with `main`.
3. Check `git diff -M main --stat`: the 4 moves must show as renames, with nothing outside `backend/tests/bank/` apart from the issue and plan files.

## Files to Change

Moved to `backend/tests/bank/support/reconciliations/`, with their paths updated:

- `support/build-reconciliation-services.ts`
- `support/reconciliation-e2e.ts`
- `support/reconciliation-seed.ts`
- `support/reconciliation-service.helpers.ts`

Import paths only:

- `accounts/account-reconciliation-locks.e2e-spec.ts`
- `bills/bill-payment-undo-locks.e2e-spec.ts`
- `reconciliations/reconciliation-bounds.e2e-spec.ts`
- `reconciliations/reconciliation-lifecycle.e2e-spec.ts`
- `reconciliations/reconciliation-ticks.e2e-spec.ts`
- `reconciliations/reconciliation.balances.integration-spec.ts`
- `reconciliations/reconciliation.query.integration-spec.ts`
- `reconciliations/reconciliation.service/reconciliation.service.finish.spec.ts`
- `reconciliations/reconciliation.service/reconciliation.service.spec.ts`
- `reconciliations/reconciliation.service/reconciliation.service.tick.spec.ts`
- `reconciliations/reconciliations.access.e2e-spec.ts`
- `reconciliations/reconciliations.e2e-spec.ts`
- `support/build-transfer-link.ts`
- `support/build-transfer-pair.ts`
- `support/lock-states-e2e.ts`
- `support/transaction-locks-e2e.ts`
- `support/transfer-locks-e2e.ts`
- `transactions/transaction.writer.spec.ts`
- `transactions/transactions.ledger.e2e-spec.ts`

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- `reconciliation-seed.ts` is used only by the two integration specs, so `yarn coverage` alone does not prove its move.
- No Jest, TypeScript or ESLint configuration change: the configs do not name these files.
- No documentation change: `docs/agents/modules/bank.md` already describes `support/reconciliations/`.
- No security, data-access or cache review is needed: no endpoint or application code changes.
