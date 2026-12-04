## Problem

`backend/src/database/tests/integration/bank-schema.integration-spec.ts` (1015 lines, 42 KB) holds both the base table schema tests (one `describe` per table) and the migration suites (schedule fields, schedule fields backfill, expand provider bills, contract provider bills), plus a final `down` chain test. It also defines its own `insert*` and `indexColumns` helpers.

## Proposal

Split the spec into three files, which is the per-domain cap. The split follows the existing `describe` boundaries:

| New file | Original `describe` blocks |
|---|---|
| `bank-schema.tables.integration-spec.ts` | `bank_accounts`, `bank_transactions`, `bank_debt_details`, `bank_investment_details`, `bank_provider_expense_details`, `bank_provider_bills`, `bank_bill_payments`, `bank_reconciliations`, `bank_transfers`, `down` |
| `bank-schema.provider-bills.integration-spec.ts` | `expand provider bills` (with nested `backfill` / `pre-flight` / `down`), `contract provider bills` |
| `bank-schema.schedule-fields.integration-spec.ts` | `schedule fields`, `schedule fields backfill` |

- The domain prefix stays `bank-schema` in all three files, so the names follow `<domain>.<axis>.integration-spec.ts`. The proposed `bank-migration.*` names would have started a second domain.
- The `down` chain test (it undoes every bank migration back to `bank_accounts`) goes into the **tables** file. It checks the bank schema as a whole, not one migration, and a fourth file would exceed the cap.
- Each file keeps its own `beforeAll` (`createTestDataSource`), `beforeEach` (`resetDatabase` and then `ds.runMigrations()`) and `afterAll` (`ds.destroy()`), unchanged. This matches the other integration specs. No shared setup function is added. The nested `beforeEach` blocks that call `resetDatabase` and `runMigrationsUpTo(...)` stay where they are. `contract provider bills` relies on the fully migrated state from the outer `beforeEach`.

### Shared helpers

A helper moves out of the spec only if two or more of the new files use it (the fixture rule). Everything else stays local in the one file that uses it.

- **`backend/src/database/tests/integration/support/bank-seed.ts`** (new file in a new `support/` folder). The existing `schema-inspection.ts` and `test-data-source.ts` stay where they are, directly in `integration/`, and are not moved. Each helper takes the `DataSource` as its first argument, with no module-level state:
  - `insertAccount` and its `Owner` interface: used by all three files.
  - `insertBill`: used by tables and provider-bills.
  - `insertPayment`: used by tables and provider-bills.
  - The table-name constants used by two or more files (`ACCOUNTS`, `PROVIDER_EXPENSE_DETAILS`, `DEBT_DETAILS`, `BILLS`, `OLD_BILLS`, `BILL_PAYMENTS`, …), exported as constants.
- **`indexColumns`** moves into the existing `schema-inspection.ts`, next to `indexNames`, because it is a generic schema-inspection helper. The tables and provider-bills files both use it.
- **These stay local to `bank-schema.tables.integration-spec.ts`:** `insertTransaction`, `insertDebtDetails`, `insertInvestmentDetails`, `insertProviderExpenseDetails`, `insertReconciliation`, `insertTransfer`, `PROVIDER_SCHEDULE_COLUMNS`, and the table constants only that file uses (`TRANSACTIONS`, `INVESTMENT_DETAILS`, `RECONCILIATIONS`, `TRANSFERS`).
- **`SCHEDULE_TABLES` stays local to the schedule-fields file.** The migration imports (`ALTER_BILLS_SQL`, `BankExpandProviderBills20261117120025`, `BankContractProviderBills20261120120026`) and the per-`describe` seeds (`seedProvider`, `seedPayment`, `seedRecurring`, `recurringBills`, `schedules`, `runDown`) stay inside their `describe` blocks in the provider-bills file.

### Migration harness

The `MIGRATIONS` list and `runMigrationsUpTo` **stay in `test-data-source.ts`** and are not moved or duplicated. The original proposal said to put the `MIGRATIONS` list in `bank-seed.ts`, but it already lives in the harness. Every migration must stay in that list, or `migrations-registry.integration-spec.ts` fails.

`yarn test:integration` runs `--runInBand` against `ward_mysql_test`. The split makes review easier but does not make the run faster.

## Scope

**In scope:** the three new spec files, the new `integration/support/` folder holding `bank-seed.ts`, adding `indexColumns` to `schema-inspection.ts`, and deleting `bank-schema.integration-spec.ts`.

**Out of scope:**
- The look-alike `insertAccount` helpers in `accountant-charges`, `bill-payments`, `bills-calendar`, `ledger`, `payment-generated`, `reconciliation`, `transfer-counterpart` and `transfer-pair`. Those helpers save TypeORM entities through repositories (`accounts.save(accounts.create({...}))` with `Partial<Account>`). They are not the raw-SQL `insertAccount(ds, owner, name)` used here, so they stay as they are.
- Rewriting any test. Blocks are moved verbatim, apart from import changes.
- The `down` chain's dependence on the bank migrations being the last ones in the list. It is already like that today; this change only moves the test.

## Alternatives considered

- **One file per table / per migration.** Rejected: more than three files breaks the per-domain cap.
- **Put the expand and contract migrations in separate files.** Rejected: each is small, they test the same provider-bills refactor, and splitting them would also break the cap.
- **Put every helper in `support/`.** Rejected: most helpers have a single consumer after the split, so moving them would break the fixture rule.

## Testing strategy

- **Test parity.** The original file has **69** tests: 63 `it()` blocks and 6 `it.each` blocks over `SCHEDULE_TABLES`, which has one entry, so each yields one case. Run the integration suite with `--verbose` (or `--json`) before and after the change. Compare the sorted test titles below the top-level `describe`, since the new files may rename that one. The lists must match exactly, and the pull request states the counts (69 before, 69 after).
- `docker-compose run --rm ward_tests yarn test:integration` passes, including `migrations-registry` and `migrations-round-trip`.
- `docker-compose run ward_tests yarn coverage` and `docker-compose run ward_tests yarn lint` pass.

## Non-applicable concerns

These don't apply, because the change only touches test files and has no runtime effect: owning module (`database` tests), data sensitivity, performance and security, memory footprint, caching, backward compatibility.

## Sequencing

Independent; can proceed in parallel.

## Acceptance rules

- Every `it()` block present before the change still exists after it; the count per original file is stated in the pull request.
- No test is deleted and no assertion is relaxed.
- At most three split files per domain; over-cap axes are merged. Split axes follow existing `describe` boundaries.
- Naming: `<domain>.<axis>.spec.ts` / `<domain>.<axis>.e2e-spec.ts` / `<domain>.<axis>.integration-spec.ts`, kebab-case.
- Every relative import uses the `.js` extension (ES Modules, NodeNext).
- A fixture stays local unless used by two or more files; the change that adds the second consumer moves it to `support/`. Mutated fixtures are exported as factories, others as constants.
- Shared setup that needs a per-file override takes an options object, not a second setup function.
- No production source file changes — only `tests/` directories.
- `docker-compose run ward_tests yarn coverage`, `docker-compose run --rm ward_tests yarn test:integration` and `docker-compose run ward_tests yarn lint` are green.

## Context

Part of #211 (reduce spec file size). Owner: backend agent.
