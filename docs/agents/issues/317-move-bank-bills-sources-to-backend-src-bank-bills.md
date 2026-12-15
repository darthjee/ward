# Issue: Move bank bills sources to backend/src/bank/bills

## Description
Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **bills** concern into `backend/src/bank/bills/`, and its DTOs into `backend/src/bank/bills/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

Owner: **backend** agent.

## Problem
The 16 bill sources still sit flat in `backend/src/bank/`, and their 4 DTOs in the shared `backend/src/bank/dto/`, while their specs are already grouped in `backend/tests/bank/bills/`.

## Expected Behavior
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- No `.ts` file of this concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- No import path still points at an old location.
- Every moved file shows up as a rename in git, and only its import paths change.

## Solution

### Sequencing
The blocker, #316 (`provider-bills/`), is merged, so this can start. The moves run one after another, because each one edits the shared `bank.module.ts`, `bank-routes.module.ts` and `tests/bank/support/` imports. #318 (`accounts/`) comes next and is the last one.

### Files to move
Into `backend/src/bank/bills/`:

- `bills.controller.ts`
- `bill.service.ts`
- `bill-response.ts`
- `bill-conflicts.ts`
- `bill-schedule.ts`
- `bill-shared.ts`
- `bill-source.resolver.ts`
- `bill-history.service.ts`
- `bill-payments.controller.ts`
- `bill-payment.service.ts`
- `bill-payment.writer.ts`
- `bill-payment-amount-sync.ts`
- `bill-payment-undo.ts`
- `bill-payment-undo-locks.ts`
- `payment-body.ts`
- `payment-description.ts`

Into `backend/src/bank/bills/dto/` (from `backend/src/bank/dto/`):

- `create-bill.dto.ts`
- `update-bill.dto.ts`
- `list-bills-query.dto.ts`
- `pay-occurrence.dto.ts`

### Files that stay
- The module-level and cross-concern files at the Bank root (`bank.module`, `bank-module.loader`, `bank-routes.module`, `bank-config.module`, `bank.config`, `settings.controller`, `currency`, `pagination`, `ledger-date`, `amount-input`, `mysql-errors`, `body-reference-errors`, `occurrence-generator`, `occurrence-response`, `account-fields`), the shared `entities/` folder and `dto/field-validators.ts`.
- `paying-account.resolver.ts` and the `account-*` files: the bill files import some of them, but they belong to `accounts/` and move in #318. Until then, import them from the Bank root.
- `tests/bank/calendar.occurrences.spec.ts`: it tests both `bill-schedule` (moving) and the root `occurrence-response`, so it stays at the test root, as #297 decided. Do not split it; only rewrite its import.

### Imports to rewrite
Found on `main` at `a9aeef0`:

- In the moved files: relative imports of anything outside `bills/` gain one `../`, and imports of `provider-bills/` files become `../provider-bills/...`.
- In 13 other source files:
  - Bank root: `bank.module` (including its re-exports), `bank-module.loader`, `bank-routes.module`, `occurrence-response`.
  - `calendar/`: `calendar.query`, `calendar.service`.
  - `provider-bills/`: `provider-bill-payment.service`, `provider-bill-payments.controller`, `provider-bill.resolver`, `provider-bill.service`.
  - `transactions/transaction.service`, `transfers/transfer-pair-guards`, `transfers/transfer-pair.writer`.
- In 12 test files:
  - `tests/bank/`: `bank-module.loader.spec.ts`, `calendar.occurrences.spec.ts`, `calendar/calendar.service.spec.ts`, `provider-bills/provider-bill.schedule.spec.ts`, `bills/bill-conflicts.spec.ts`, `bills/bill-history.spec.ts`, `bills/bill-payment.writer.spec.ts`, `support/bill-payment-writer.fake-database.ts`, `support/calendar.fixtures.ts`.
  - `tests/database/integration/`: `bill-payments.races.integration-spec.ts`, `bill-payments.writes.integration-spec.ts`, `support/bill-payments-setup.ts`.
- No `jest.mock` path or dynamic import points at a moved file.

### Rules
- Use `git mv`, so every move shows up as a rename (git's default 50% threshold), not as a delete plus an add. The 90% similarity originally asked for is not reachable here: rewriting the imports alone leaves 10 of the 20 files between 78% and 89% (lowest: `bill-response.ts`). Change nothing but import paths in the moved files.
- Every spec of a moved file must sit in `tests/bank/bills/` (the mirror rule). Apart from the cross-concern spec above, they already do, so no spec is expected to move.
- Lazy-loading boundary: controllers and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.
- Docs: no page outside `docs/agents/issues/` names a moved source path today. Search again before finishing, and update any that does.

## Benefits
Bill sources mirror their tests, files are easier to find, and `accounts/` (#318) can move next and close the epic.
