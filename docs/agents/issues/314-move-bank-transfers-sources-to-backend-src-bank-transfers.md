# Issue: Move bank transfers sources to backend/src/bank/transfers

## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **transfers** concern into `backend/src/bank/transfers/`, and its DTO into `backend/src/bank/transfers/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

Blocked by #313 (`transfer-links/`): the moves of #297 run one after another, because each one edits shared Bank files. The `accountant/` (#310) and `calendar/` (#311) moves are the pattern to copy; #315 (`transactions/`) comes next.

**Owner:** `backend` agent.

## Problem

The transfers sources sit flat in `backend/src/bank/`, while their specs are already grouped in `backend/tests/bank/transfers/`, so the tests do not mirror the source.

## Expected Behavior

- No `.ts` file of the transfers concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- Git detects all 13 moves as renames, and only import lines (paths and their order) change in the moved files. A simulated move puts six files below 90% similarity, because they are short or import-heavy: `transfers.controller.ts` (about 70%), `transfer-pair-guards.ts` (about 76%), `transfer-destination.resolver.ts` and `create-transfer.dto.ts` (about 88%), `transfer.service.ts` and `transfer.writer.ts` (about 89%). That is accepted; the other seven stay at about 90% or more. Import reordering may shift these figures slightly.

## Solution

### Files to move (with `git mv`)

Into `backend/src/bank/transfers/`:

- `transfers.controller.ts`
- `transfer.service.ts`
- `transfer.writer.ts`
- `transfer-body.ts`
- `transfer-conflicts.ts`
- `transfer-counterpart.query.ts`
- `transfer-description.ts`
- `transfer-destination.resolver.ts`
- `transfer-locks.ts`
- `transfer-pair-guards.ts`
- `transfer-pair.writer.ts`
- `transfer-response.ts`

Into `backend/src/bank/transfers/dto/` (from `backend/src/bank/dto/`):

- `create-transfer.dto.ts`

No spec moves: every unit and e2e spec in `tests/bank/transfers/` covers this concern, and none that directly tests a moved file sits elsewhere. `transactions/transaction-response.spec.ts` uses `pairCounterparts` but tests `transaction-response`, so it stays.

### Imports to rewrite

- Inside the moved files. The paths into `reconciliations/` and `transfer-links/` are the ones left by #312 and #313.
- Module wiring: `src/bank/bank.module.ts` (including its `export { TransferService }`), `src/bank/bank-module.loader.ts` (`import type`) and `src/bank/bank-routes.module.ts` (`TransfersController`).
- Other concerns that use the transfer helpers: `transaction.service.ts`, `transaction.writer.ts`, `transaction-response.ts`, `bill-payment-undo-locks.ts`, and the three #313 files (`transfer-links.controller.ts`, `transfer-link.writer.ts`, `counterpart-transaction.resolver.ts`).
- **`jest.mock` paths:** 37 test files mock `src/bank/transfer-counterpart.query.js` by path. They are spread over most concern folders of `tests/bank/`, plus `org-roles.e2e-spec.ts` and `bank-lazy-loading.e2e-spec.ts` at the test root. All of them need the new path, and so does the `jest.requireActual` in `tests/bank/support/in-memory-transfer-counterpart.query.ts`. `yarn typecheck` does not check these strings, so search for the old path as well as running the suites.
- Specs and support: `tests/bank/transfers/`, `bank-module.loader.spec.ts`, `transactions/transaction-response.spec.ts`, `support/build-transaction-writers.ts` and `support/in-memory-transfer-counterpart.query.ts`.
- `tests/database/integration/`: `transfer-counterpart`, `transfer-links` and `transfer-pair` (`.integration-spec.ts`).

### Rules

- Module-level and cross-concern files at the Bank root, the shared `entities/` folder and `dto/field-validators.ts` stay where they are.
- Files of concerns not yet moved stay flat, even when transfers imports them: `transaction-*`, `payment-generated.query`, `bill-*` and `account*` belong to later sub-issues.
- Lazy-loading boundary: `transfers.controller.ts` and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- `tests/bank/support/` is not split by concern: `build-transfer-pair.ts`, `transfer-pair.helpers.ts`, `transfers-e2e.ts`, `transfer-locks-e2e.ts` and `in-memory-transfer-counterpart.query.ts` stay there.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

### Docs

No doc currently names a moved file path, so no doc change is expected; search again before opening the PR. The notes about the flat `src/bank/` in `docs/agents/modules/bank.md#tests` and `docs/agents/contributing.md` are left for the last sub-issue of #297 (`accounts/`).

## Benefits

- The transfers specs mirror their source, as in the rest of the project.
- The flat `src/bank/` folder shrinks by 12 files, in one reviewable PR.
