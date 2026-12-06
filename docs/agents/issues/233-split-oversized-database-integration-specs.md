# Issue: Split oversized database integration specs

## Description

Responsible agent: **backend**.

Reduce each file listed below to **≤ 300 lines**, without changing what is tested. Part of epic #232 (reduce oversized backend test files). `backend/eslint.config.mjs` currently turns `max-lines` off for spec files; a later sub-issue of #232 re-enables it as a warning at 300 lines, so these files must be under the limit first.

## Problem

These database integration specs are over the 300-line limit:

- `backend/src/database/tests/integration/bank-schema.tables.integration-spec.ts` (653 lines)
- `backend/src/database/tests/integration/reconciliation.integration-spec.ts` (407 lines)
- `backend/src/database/tests/integration/bill-payments.integration-spec.ts` (369 lines)

## Expected Behavior

### Acceptance criteria

- Every file below (and every file it was split into) is ≤ 300 lines.
- Same number of test cases before and after (compare the counts reported by the relevant jest run); any difference caused by a class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full test suites pass.

### Verification

- Run `npm run test:integration` before and after: the total test count must be identical (today: 54 in `bank-schema.tables` (one is an `it.each` over `PROVIDER_SCHEDULE_COLUMNS`, so jest reports more cases), 25 in `reconciliation`, 14 in `bill-payments`, counted as `it(` / `it.each(` calls; confirm with the "before" run and put both numbers in the PR).
- The `describe`/`it` titles stay the same, so the cases can be matched one to one.
- Integration specs run `--runInBand`, so more files only add one data-source setup each; note the before/after run time in the PR.

## Solution

### Techniques

Pick per file whatever fits best:

- Break a spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`, e.g. `bills.crud.e2e-spec.ts`).
- Extract static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Extract factories as plain TypeScript builder functions (e.g. `buildAccount(overrides)`), no new dependency.
- Extract repeated test patterns (owner/role matrices, lock checks, 401/403/404 cases, CRUD shapes) into helper functions that register `describe`/`it` blocks.
- Only when a spec is large because the class under test does too much: split the production class, with no behavior, route or response change.

### Conventions

- New helpers go in **new, domain-named files** in the module's own `tests/support/` folder, to avoid conflicts with the other #232 sub-issues running in parallel. Existing shared support files (`bank-e2e.ts`, `build-bank-test-app.ts`, `in-memory-bank-repos.ts`, `owner-matrix.ts`, …) may be reused, and only edited additively.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

### Shared support (decided)

- **Migrated data source lifecycle:** all three files (and 19 other integration specs) repeat the same `createTestDataSource` / `resetDatabase` + `runMigrations` / `destroy` block. Extract it once into `backend/src/database/tests/integration/support/migrated-data-source.ts` (e.g. `useMigratedDataSource(): () => DataSource`, registering the `beforeAll`/`beforeEach`/`afterAll` hooks). Only the new files from this issue use it; moving the other integration specs to it is **out of scope**.
- **Schema seeds:** the raw-SQL insert helpers and table-name constants of `bank-schema.tables` (`insertTransaction`, `insertDebtDetails`, `insertInvestmentDetails`, `insertProviderExpenseDetails`, `insertReconciliation`, `insertTransfer`, `TRANSACTIONS`, `INVESTMENT_DETAILS`, `RECONCILIATIONS`, `TRANSFERS`, `PROVIDER_SCHEDULE_COLUMNS`) move into the existing `support/bank-seed.ts` (65 lines today), next to `insertAccount`/`insertBill`/`insertPayment` and the other table constants. If it would pass 300 lines, put the new ones in a sibling `support/bank-schema-seed.ts` instead.
- **Entity factories:** the repository-based `insertAccount` / `insertTransaction` / `insertReconciliation` / `finish` / `undo` helpers of `reconciliation` go to `support/reconciliation-seed.ts`, taking the repositories (or the `DataSource`) as arguments instead of closing over `let` variables.

### Plan per file (decided)

The split follows the existing precedent of `bank-schema.provider-bills.integration-spec.ts` and `bank-schema.schedule-fields.integration-spec.ts` (one `bank-schema.<topic>` file per topic). File names keep the `.integration-spec.ts` suffix so `jest.integration.config.mjs` (`testRegex: '.*\.integration-spec\.ts$'`) still picks them up.

#### `bank-schema.tables.integration-spec.ts` (653) → deleted, replaced by

| New file | Content (current `describe`) |
| --- | --- |
| `bank-schema.accounts.integration-spec.ts` | `bank_accounts` |
| `bank-schema.transactions.integration-spec.ts` | `bank_transactions`, `bank_transfers` |
| `bank-schema.account-details.integration-spec.ts` | `bank_debt_details`, `bank_investment_details`, `bank_provider_expense_details` |
| `bank-schema.bills.integration-spec.ts` | `bank_provider_bills`, `bank_bill_payments` |
| `bank-schema.reconciliations.integration-spec.ts` | `bank_reconciliations` |
| `bank-schema.down.integration-spec.ts` | `down` (the full migration rollback chain) |

The three account-details tables share the same three checks (`uses account_id as the primary key`, `rejects details of an unknown account`, `deletes the details with their account (FK ON DELETE CASCADE)`): extract them into a shared behavior, e.g. `support/account-details-table.behavior.ts` exporting `itBehavesLikeAnAccountDetailsTable(table, insertDetails)`. The column/type checks stay per table.

#### `reconciliation.integration-spec.ts` (407) → deleted, replaced by

| New file | Content |
| --- | --- |
| `reconciliation.balances.integration-spec.ts` | `clearedBalance`, `tickedSum`, `ledger reconciliation`, `lastReconciledDate` |
| `reconciliation.query.integration-spec.ts` | `ReconciliationQuery` (`lockTransactions`, `lockTicked`, tick/untick, `markFinished`/`reopen`, `transactionCounts`, `latestFinished`/`openStatement`, `hasAny`, `historyPage`) |

Both use `support/reconciliation-seed.ts`.

#### `bill-payments.integration-spec.ts` (369) → deleted, replaced by

| New file | Content |
| --- | --- |
| `bill-payments.writes.integration-spec.ts` | write + undo, `the linked pair`, `undo under the reconciliation locks`, the unique-key race rollback |
| `bill-payments.races.integration-spec.ts` | `races past the pre-checks (row locks)`, including `recurring provider bills` |

The shared setup (repositories, `BillPaymentWriter` wiring, `insertAccount(type)`, `PAID`, `ALICE`, `settle`) moves to `support/bill-payments-setup.ts`.

## Benefits

- Smaller, topic-focused integration specs that are easier to read and change.
- Clears the way for #232 to turn `max-lines` back on (as a warning at 300 lines) for spec files.
- A reusable migrated-data-source lifecycle helper and seed helpers for later integration specs.
