# Backend Plan: Move Bank account and account-type test support into support/accounts and support/account-types

Main plan: [plan.md](plan.md)

## Overview
A pure file move (`git mv`) of 10 test helpers, with path updates in the moved files and in the 17 specs that import them, plus two documentation edits. The work belongs to the `backend` agent, including the two docs the issue assigns to it.

## Context
First sub-issue of Epic #348, which groups the flat `backend/tests/bank/support/` by concern. The issue's file and importer lists were checked against the branch and are complete: 23 importing files, 17 specs plus 6 of the moved files themselves. Nothing in `backend/src/`, the Jest, TypeScript and ESLint configs, or CI names these files, so no configuration changes are needed.

## Implementation Steps

### Step 1 — Move the files and update the paths

Before editing, record the baseline suite and test counts and the coverage percentages of `yarn coverage` and `yarn test:integration`.

1. Create `support/accounts/` and `support/account-types/` and `git mv` the files listed below.
2. In the moved files, update the relative paths:

   | Where | From | To |
   |---|---|---|
   | All files importing source | `'../../../src/` | `'../../../../src/` |
   | `account-service-setup.ts` | `'../account.test-support.js'` | `'../../account.test-support.js'` |
   | `account-types/` files | `'./bank-e2e.js'` | `'../bank-e2e.js'` |
   | `account-types/` files | `'./build-bank-test-app.js'` | `'../build-bank-test-app.js'` |
   | `account-types/` files | `'./in-memory-bank-repos.js'` | `'../in-memory-bank-repos.js'` |
   | `account-types/` files | `'./owner-matrix.js'` | `'../owner-matrix.js'` |

   Imports of `./account-type-e2e.js` and `./account-type-spec.js` keep `./`: those files move together.
3. In the 17 specs, insert the folder after `support/`, at either depth (`'../support/` or `'../../support/`): `accounts/` for `account-dtos.pipes.js` and `account-service-setup.js`, `account-types/` for the other eight. Limit every bulk replacement to `backend/tests/bank/`: `backend/tests/auth/support/account-service-setup.ts` and its three importing specs must not change.
4. Run `docker-compose run --rm ward_tests yarn lint_fix` and review the diff: it may only reorder import lines.
5. Run the commands under CI Checks and compare the results with the baseline.
6. Check that `git diff -M --stat` shows the 10 files as renames, and that nothing under `backend/tests/auth/` or `backend/src/` changed.

### Step 2 — Document the target layout

Describe the final layout as it will be at the end of the Epic, without a transitional note.

- `docs/agents/modules/bank.md`, Tests section, `support/` item: replace "It is not split by concern." with:
  - the sub-folders: `account-types/`, `accountant/`, `accounts/`, `bills/`, `calendar/`, `provider-bills/`, `reconciliations/`, `transactions/`, `transfer-links/`, `transfers/`, plus `in-memory/`;
  - the five files that stay at the `support/` root: `bank-e2e.ts`, `build-bank-test-app.ts`, `lock-states-e2e.ts`, `org-roles.fixtures.ts`, `owner-matrix.ts`;
  - the placement rule: a helper that serves one concern goes to `support/<concern>/`, even when another concern also imports it; the in-memory doubles go to `support/in-memory/`; the shared harness and cross-concern helpers stay at the `support/` root.
- `docs/agents/contributing.md`, Backend section, "Root and `support/`" item: replace "and is not split" with: a module with a large `support/` may group it by concern, as Bank does (link it to `modules/bank.md#tests`); small ones stay flat.

## Files to Change

Moved to `backend/tests/bank/support/accounts/`:
- `account-dtos.pipes.ts`, `account-service-setup.ts` — new location, paths updated

Moved to `backend/tests/bank/support/account-types/`:
- `account-type-e2e.ts`, `account-type-scenarios.ts`, `account-type-spec.ts`, `account-type-validation.ts`, `debt-account-handler.fixtures.ts`, `debt-accounts.fixtures.ts`, `investment-accounts.fixtures.ts`, `provider-expense-accounts.fixtures.ts` — new location, paths updated

Import paths only, in `backend/tests/bank/account-types/`:
- `account-dtos.nested.spec.ts` — uses `support/accounts/`; all others below use `support/account-types/`
- `debt-account.handler/debt-account.handler.spec.ts`
- `debt-account.handler/debt-account.handler.update.spec.ts`
- `debt-accounts.e2e-spec.ts`
- `debt-accounts.validation.e2e-spec.ts`
- `investment-accounts.e2e-spec.ts`
- `investment-accounts.validation.e2e-spec.ts`
- `provider-expense-accounts.bills-summary.e2e-spec.ts`
- `provider-expense-accounts.e2e-spec.ts`
- `provider-expense-accounts.schedule.e2e-spec.ts`
- `provider-expense-accounts.validation.e2e-spec.ts`

Import paths only, in `backend/tests/bank/accounts/` (all use `support/accounts/`):
- `account-dtos.spec.ts`
- `account.service/account.service.debt.spec.ts`
- `account.service/account.service.investment.spec.ts`
- `account.service/account.service.provider-expense.spec.ts`
- `account.service/account.service.regular.spec.ts`
- `account.service/account.service.regular.update.spec.ts`

Documentation:
- `docs/agents/modules/bank.md` — `support/` layout and placement rule
- `docs/agents/contributing.md` — allow a large `support/` to be grouped by concern

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- The moved files must keep their names and, apart from import lines, their content.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`). Jest strips it, so only `yarn typecheck` catches a missing one.
- If a matching helper was added on `main` since the issue was written, apply the placement rule; leave an ambiguous one at the `support/` root and say so in the PR.
- The other helpers, including the in-memory doubles, are moved by later sub-issues of the Epic. Do not move them here.
- No endpoint, authentication or response changes, so the `security`, `cache` and `data-access` reviews do not apply.
