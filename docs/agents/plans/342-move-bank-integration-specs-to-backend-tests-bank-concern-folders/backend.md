# Backend Plan: Move Bank integration specs to backend/tests/bank concern folders

Main plan: [plan.md](plan.md)

## Overview
Use `git mv` to place each spec in the folder of the concern it primarily tests, move the two Bank-only helpers to `backend/tests/bank/support/`, update the imports, then update three doc pages.

## Context
- `backend/tests/database/integration/` holds 29 `*.integration-spec.ts` files: 13 Bank query/service specs (to move) and 16 schema/migration specs (to keep).
- The shared harness (`test-data-source.ts`, `schema-inspection.ts`, `support/migrated-data-source.ts`) and the schema-only helpers (`support/bank-seed.ts`, `support/account-details-table.behavior.ts`) stay where they are.
- The Auth specs already import the harness across folders; follow `backend/tests/auth/sessions/token-rotation.integration-spec.ts`.
- `jest.integration.config.mjs` already matches `tests/**/*.integration-spec.ts`, so no config changes are needed.
- All target concern folders, and `backend/tests/bank/support/`, already exist. No target file name is taken.

## Implementation Steps

### Step 1 — Move the specs and helpers

1. Before moving anything, record the suite and test counts of `yarn test` and `yarn test:integration`. The branch has no code changes yet, so its counts are those of `main`.
2. `git mv` the two helpers, keeping their names, then the 13 specs, as listed in [Files to Change](#files-to-change). Put each spec directly in its concern folder: no per-source-file folders (that is #344).
3. Update the imports:

   | Imported file | Old path | New path |
   |---|---|---|
   | `src/` files, in the specs | `../../../src/...` | unchanged |
   | `src/` files, in the two helpers | `../../../../src/...` | `../../../src/...` |
   | `test-data-source.js` | `./test-data-source.js` | `../../database/integration/test-data-source.js` |
   | `migrated-data-source.js` | `./support/migrated-data-source.js` | `../../database/integration/support/migrated-data-source.js` |
   | `bill-payments-setup.js` | `./support/bill-payments-setup.js` | `../support/bill-payments-setup.js` |
   | `reconciliation-seed.js` | `./support/reconciliation-seed.js` | `../support/reconciliation-seed.js` |

4. Reorder the import lines as `import/order` requires: `typeorm`, then `../../../src/...`, then `../../database/...`, then `../support/...`. `yarn lint_fix` can do this, but check that it changed only the moved files.
5. Change nothing else in the files.

### Step 2 — Update the documentation

- `docs/agents/modules/bank.md`, "Tests": add a bullet saying that the MySQL-backed integration specs (`*.integration-spec.ts`) live in the concern folders, use the shared harness in `tests/database/integration/`, and keep their Bank-only helpers in `support/`. Extend the `support/` bullet if needed so the two agree.
- `docs/agents/contributing.md`, "Transitional state": remove only the clause about the Bank integration specs and its #342 link. Keep the #344 clause, and reword the sentence so it reads well with a single remaining legacy layout.
- `docs/agents/architecture/backend.md`, "Integration specs": the harness paths stay as they are. Add that a module's own integration specs go in `tests/<module>/<concern>/`, and that only the schema and migration ones stay in `tests/database/integration/`. Check that the `tests/database/` list right below still agrees.

### Verification

- The unit and integration suites pass with the same suite and test counts as recorded in Step 1.
- `find backend/tests/database/integration -name '*.integration-spec.ts' | wc -l` gives 16, and the same command on `backend/tests/bank` gives 13.
- `grep -rnE "bill-payments-setup|reconciliation-seed" backend/tests` shows only `backend/tests/bank/` files.
- `git diff -M --stat origin/main` shows renames, import changes and docs only, with nothing under `backend/src/`.

## Files to Change

Moved from `backend/tests/database/integration/` to `backend/tests/bank/` (imports updated):

- `accountant-charges.integration-spec.ts` → `accountant/`
- `bill-payments.races.integration-spec.ts` → `bills/`
- `bill-payments.writes.integration-spec.ts` → `bills/`
- `bills-calendar.integration-spec.ts` → `calendar/`
- `provider-bills.integration-spec.ts` → `provider-bills/`
- `provider-bills-summary.integration-spec.ts` → `provider-bills/`
- `reconciliation.balances.integration-spec.ts` → `reconciliations/`
- `reconciliation.query.integration-spec.ts` → `reconciliations/`
- `ledger.integration-spec.ts` → `transactions/`
- `payment-generated.integration-spec.ts` → `transactions/`
- `transfer-links.integration-spec.ts` → `transfer-links/`
- `transfer-counterpart.integration-spec.ts` → `transfers/`
- `transfer-pair.integration-spec.ts` → `transfers/`
- `support/bill-payments-setup.ts` → `support/`
- `support/reconciliation-seed.ts` → `support/`

Edited:

- `docs/agents/modules/bank.md` — where the Bank integration specs, harness and helpers live
- `docs/agents/contributing.md` — drop the #342 transitional clause
- `docs/agents/architecture/backend.md` — placement rule for integration specs

## CI Checks

- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes

- `docs/agents/` belongs to the `architect`, but these edits only describe this move, so they are planned here as part of the same change. The architect may make them instead.
- Commit the move and the docs separately, so the first commit is a clean set of renames.
- Both helpers export an `insertAccount`, and so does `support/bank-seed.ts`. Keep each spec importing from the helper it uses today; do not merge them.
- #344 will later group these specs into per-source-file folders.
