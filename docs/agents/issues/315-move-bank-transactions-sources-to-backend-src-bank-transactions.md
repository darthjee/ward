# Issue: Move bank transactions sources to backend/src/bank/transactions

## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **transactions** concern into `backend/src/bank/transactions/`, and its DTOs into `backend/src/bank/transactions/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

Blocked by #314 (`transfers/`): the moves of #297 run one after another, because each one edits shared Bank files. The `accountant/` (#310) and `calendar/` (#311) moves are the pattern to copy; #316 (`provider-bills/`) comes next.

**Owner:** `backend` agent.

## Problem

The transactions sources sit flat in `backend/src/bank/`, while their specs are already grouped in `backend/tests/bank/transactions/`, so the tests do not mirror the source.

## Expected Behavior

- No `.ts` file of the transactions concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- Git detects all 9 moves as renames, and only import lines (paths and their order) change in the moved files. A simulated move puts four files below 90% similarity, because they are short or import-heavy: `transactions.controller.ts` and `update-transaction.dto.ts` (about 85%), `create-transaction.dto.ts` (about 87%) and `transaction-edit-rules.ts` (about 89%). That is accepted; the other five stay at about 90% or more. Import reordering may shift these figures slightly.

## Solution

### Files to move (with `git mv`)

Into `backend/src/bank/transactions/`:

- `transactions.controller.ts`
- `transaction.service.ts`
- `transaction.writer.ts`
- `transaction-response.ts`
- `transaction-edit-rules.ts`
- `ledger.query.ts`
- `payment-generated.query.ts`

Into `backend/src/bank/transactions/dto/` (from `backend/src/bank/dto/`):

- `create-transaction.dto.ts`
- `update-transaction.dto.ts`

No spec moves: the specs of the moved files are already in `tests/bank/transactions/`, and none that directly tests a moved file sits elsewhere.

### Imports to rewrite

- Inside the moved files. The paths into `reconciliations/` and `transfers/` are the ones left by #312 and #314.
- Module wiring: `src/bank/bank.module.ts` (including its `export { TransactionService }`), `src/bank/bank-module.loader.ts` (`import type`) and `src/bank/bank-routes.module.ts` (`TransactionsController`).
- Other concerns that use the transaction helpers: `accountant/accountant.service.ts`, `transfer-link.writer.ts` (moved by #313), and `transfer.writer.ts`, `transfer-pair.writer.ts`, `transfer-pair-guards.ts` and `transfer-response.ts` (moved by #314).
- **`jest.mock` paths:** 56 test files mock `src/bank/ledger.query.js` by path, and 21 of them also mock `src/bank/payment-generated.query.js`. They are spread over every concern folder of `tests/bank/`, plus `org-roles.e2e-spec.ts`, `settings.e2e-spec.ts` and `bank-lazy-loading.e2e-spec.ts` at the test root. All of them need the new path. `yarn typecheck` does not check these strings, so search for the old paths as well as running the suites. The mock of `account-balances.query.js` that often sits next to them does not change: that file moves with `accounts/`.
- Specs and support: `tests/bank/transactions/`, `bank-module.loader.spec.ts`, `transfers/transfer-pair.writer.spec.ts`, `transfers/transfer-pair.writer.update-concurrency.spec.ts`, and in `support/`: `build-transaction-writers.ts`, `build-transfer-pair.ts`, `in-memory-ledger.query.ts`, `transaction-service-setup.ts` and `transfer-pair.helpers.ts`.
- `tests/database/integration/`: `ledger`, `payment-generated`, `reconciliation.balances`, `transfer-links` and `transfer-pair` (`.integration-spec.ts`).

### Rules

- Module-level and cross-concern files at the Bank root, the shared `entities/` folder and `dto/field-validators.ts` stay where they are.
- Files of concerns not yet moved stay flat, even when transactions imports them: `account*` and `bill-conflicts` belong to later sub-issues.
- Lazy-loading boundary: `transactions.controller.ts` and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- `tests/bank/support/` is not split by concern: `in-memory-ledger.query.ts`, `in-memory-payment-generated.query.ts`, `transaction-service-setup.ts`, `transactions-e2e.ts` and `transaction-locks-e2e.ts` stay there.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

### Docs

- `docs/agents/modules/auth/organizations/owner-context.md` names `bank/payment-generated.query.ts`; change it to `bank/transactions/payment-generated.query.ts`.
- No other doc currently names a moved file path; search again before opening the PR. The notes about the flat `src/bank/` in `docs/agents/modules/bank.md#tests` and `docs/agents/contributing.md` are left for the last sub-issue of #297 (`accounts/`).

## Benefits

- The transactions specs mirror their source, as in the rest of the project.
- The flat `src/bank/` folder shrinks by 7 files, in one reviewable PR.
