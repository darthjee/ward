# Issue: Move bank reconciliations sources to backend/src/bank/reconciliations

## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **reconciliations** concern into `backend/src/bank/reconciliations/`, and its DTO file into `backend/src/bank/reconciliations/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

It follows the `accountant/` (#310) and `calendar/` (#311, merged in #320) moves, which are the pattern to copy. The moves of #297 run one after another, because each one edits shared Bank files; #313 (`transfer-links/`) comes next.

**Owner:** `backend` agent.

## Problem

The reconciliation sources sit flat in `backend/src/bank/`, while their specs are already grouped in `backend/tests/bank/reconciliations/`, so the tests do not mirror the source.

Unlike the two earlier moves, other concerns use these files heavily (locks, conflicts, the query), so the import churn is much wider: 19 other source files and 53 test files.

## Expected Behavior

- No `.ts` file of the reconciliations concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- Git detects all 13 moves as renames at about 90% similarity or more, and only import lines (paths and their order) change in the moved files. `reconciliation-guards.ts` and `reconciliation-viewer.ts` are the closest to the limit (about 90%).

## Solution

### Files to move (with `git mv`)

Into `backend/src/bank/reconciliations/`:

- `reconciliations.controller.ts`
- `reconciliation.service.ts`
- `reconciliation.query.ts`
- `reconciliation-balance.ts`
- `reconciliation-conflicts.ts`
- `reconciliation-eligibility.ts`
- `reconciliation-guards.ts`
- `reconciliation-lifecycle.writer.ts`
- `reconciliation-response.ts`
- `reconciliation-ticks.ts`
- `reconciliation-ticks.writer.ts`
- `reconciliation-viewer.ts`

Into `backend/src/bank/reconciliations/dto/` (from `backend/src/bank/dto/`):

- `reconciliation.dto.ts`

No spec moves: every spec in `tests/bank/reconciliations/` covers this concern, and no spec of a moved file sits elsewhere. `accounts/account-reconciliation-guard.spec.ts` and `accounts/account-reconciliation-locks.e2e-spec.ts` belong to `accounts/` and stay there.

### Imports to rewrite

- Inside the moved files.
- Module files: `bank.module.ts` (five imports and the `ReconciliationService` re-export), `bank-routes.module.ts` and `bank-module.loader.ts`.
- Other concerns in `src/bank/`:
  - accounts: `account.service`, `account.presenter`, `account-balances.query`, `account-reconciliation-guard`
  - bills: `bill-payment.writer`, `bill-payment-undo-locks`
  - transactions: `transaction.writer`, `transaction-response`, `transaction-edit-rules`, `ledger.query`
  - transfers: `transfer.writer`, `transfer-pair.writer`, `transfer-pair-guards`, `transfer-locks`
  - transfer-links: `transfer-link.writer`, `counterpart-transaction.resolver`
- `tests/bank/**`, including `bank-module.loader.spec.ts` and four `support/` files: `build-reconciliation-services.ts`, `in-memory-ledger.query.ts`, `in-memory-reconciliation.query.ts` and `reconciliation-service.helpers.ts`.
- `jest.mock('…/src/bank/reconciliation.query.js', …)` in 37 e2e specs across most Bank concerns. These are string paths, so `yarn typecheck` does not catch a missed one; search for them explicitly.
- `tests/database/integration/**`: five specs and `support/bill-payments-setup.ts`.

### Rules

- Module-level and cross-concern files at the Bank root, the shared `entities/` folder and `dto/field-validators.ts` stay where they are. So do files of other concerns, including `account-reconciliation-guard` (it goes to `accounts/` later).
- `reconciliation-conflicts`, `reconciliation-guards` and `reconciliation.query` move even though other concerns import them. Cross-concern imports are allowed, because Bank is one module.
- Lazy-loading boundary: `reconciliations.controller.ts`, `bank-routes.module.ts` and `bank-module.loader.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- `tests/bank/support/` is not split by concern: its reconciliation helpers, and `in-memory-reconciliation-repos.spec.ts`, stay there.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

### Docs

- `docs/agents/backend/routes/bank/reconciliations.md` names `backend/src/bank/reconciliation-conflicts.ts`; update it to the new path.
- The other mentions, in `docs/agents/modules/bank/reconciliation/`, use bare file names or point at the entity and the migration, so they need no change. Search again before opening the PR.
- The `docs/agents/modules/bank.md#tests` and `contributing.md` notes about the flat `src/bank/` are left for the last sub-issue of #297 (`accounts/`).

## Benefits

- The reconciliation specs mirror their source, as in the rest of the project.
- The flat `src/bank/` folder loses 12 files in one reviewable PR.
