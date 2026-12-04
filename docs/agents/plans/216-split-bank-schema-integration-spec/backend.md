# Backend Plan: Split bank-schema integration spec

Main plan: [plan.md](plan.md)

## Overview
Split `backend/src/database/tests/integration/bank-schema.integration-spec.ts` into three files. Blocks move verbatim; only the imports change. The test titles below the top-level `describe` must stay the same, and the test count must stay at 69.

| New file | Original `describe` blocks (line ranges in the current file) |
|---|---|
| `bank-schema.tables.integration-spec.ts` | `bank_accounts` L126-192, `bank_transactions` L194-240, `bank_debt_details` L242-277, `bank_investment_details` L279-308, `bank_provider_expense_details` L310-344, `bank_provider_bills` L346-398, `bank_bill_payments` L400-490, `bank_reconciliations` L815-895, `bank_transfers` L897-955, `down` L957-1014 |
| `bank-schema.provider-bills.integration-spec.ts` | `expand provider bills` L555-717 (nested `backfill` / `pre-flight` / `down`), `contract provider bills` L719-813 |
| `bank-schema.schedule-fields.integration-spec.ts` | `schedule fields` L492-529, `schedule fields backfill` L531-553 |

## Context
- Part of #211 (reduce spec file size). The rules: at most three files per domain, `<domain>.<axis>.integration-spec.ts` naming, `.js` relative imports, and a fixture stays local unless two or more files use it.
- Each new file keeps its own top-level `describe`, `let ds`, `beforeAll` (`createTestDataSource`), `beforeEach` (`resetDatabase`, then `ds.runMigrations()`) and `afterAll` (`ds.destroy()`), copied unchanged from L111-124. No shared setup function is added.
- `MIGRATIONS` and `runMigrationsUpTo` stay in `test-data-source.ts`, untouched.
- Exploration results that correct the issue's helper mapping:
  - `DEBT_DETAILS` is used by all three files. The schedule-fields file uses it through its local `SCHEDULE_TABLES = [DEBT_DETAILS]`.
  - `columnInfo` (already in `schema-inspection.ts`) is used by all three files.
  - `runMigrationsUpTo` is used by provider-bills and schedule-fields.
  - `tableNames` is used by tables and provider-bills.
  - `indexNames` is used by tables only.
- Shared table constants for `bank-seed.ts` (used by two or more files): `ACCOUNTS`, `DEBT_DETAILS`, `PROVIDER_EXPENSE_DETAILS`, `BILLS`, `OLD_BILLS`, `BILL_PAYMENTS`. There are no others.

## Steps

- [01 — Capture baseline test titles](backend/01-capture-baseline.md)
- [02 — Extract shared helpers](backend/02-shared-helpers.md)
- [03 — Create schedule-fields spec](backend/03-schedule-fields-spec.md)
- [04 — Create provider-bills spec](backend/04-provider-bills-spec.md)
- [05 — Create tables spec and delete original](backend/05-tables-spec-and-delete-original.md)
- [06 — Verify parity and CI checks](backend/06-verify-parity.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Never run `yarn` on the host. Always go through `docker-compose run --rm ward_tests ...`.
- Jest config:
  - `jest.integration.config.mjs` matches `.*\.integration-spec\.ts$`, so `support/bank-seed.ts` is not picked up as a spec.
  - The unit config (`.*\.(spec|e2e-spec)\.ts$`) does not match the new names either.
- Coverage excludes `database/**`, and `tsconfig.build.json` excludes `src/**/tests/**`, so neither the coverage numbers nor the build are affected.
- `support/bank-seed.ts` is not a spec file. ESLint's `max-lines` 300 warning applies to it, Jest globals are not available there, and its exported functions need JSDoc with param and returns descriptions.
- `import/order` is enforced: alphabetised, no blank lines between groups, and parent/sibling imports in one group.
- Two different local `seedProvider` functions exist, at L558 and L720. Each stays inside its own `describe`; do not merge them.
- The `down` chain test (L957-1014) depends on the bank migrations being last in `MIGRATIONS`. This change only moves it, into the tables file.
