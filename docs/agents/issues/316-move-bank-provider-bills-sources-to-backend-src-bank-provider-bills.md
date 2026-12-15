# Issue: Move bank provider-bills sources to backend/src/bank/provider-bills

## Description
Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **provider-bills** concern into `backend/src/bank/provider-bills/`, and its DTOs into `backend/src/bank/provider-bills/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

Owner: **backend** agent.

## Problem
The 11 provider-bill sources still sit flat in `backend/src/bank/`, and their 3 DTOs in the shared `backend/src/bank/dto/`, while their specs are already grouped in `backend/tests/bank/provider-bills/`.

## Expected Behavior
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- No `.ts` file of this concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- No import or `jest.mock` path still points at an old location.
- Every moved file shows up as a rename in git, and only its import paths change.

## Solution

### Sequencing
Blocked by #315 (`transactions/`). The moves run one after another, because each one edits the shared `bank.module.ts`, `bank-routes.module.ts` and `tests/bank/support/` imports. #317 (`bills/`) comes next.

### Files to move
Into `backend/src/bank/provider-bills/`:

- `provider-bills.controller.ts`
- `provider-bill.service.ts`
- `provider-bill-response.ts`
- `provider-bill-checks.ts`
- `provider-bill-conflicts.ts`
- `provider-bill-fields.ts`
- `provider-bill.resolver.ts`
- `provider-bill.schedule.ts`
- `provider-bills-summary.query.ts`
- `provider-bill-payments.controller.ts`
- `provider-bill-payment.service.ts`

Into `backend/src/bank/provider-bills/dto/` (from `backend/src/bank/dto/`):

- `create-provider-bill.dto.ts`
- `update-provider-bill.dto.ts`
- `list-provider-bills-query.dto.ts`

### Files that stay
- The module-level and cross-concern files at the Bank root (`bank.module`, `bank-module.loader`, `bank-routes.module`, `bank-config.module`, `bank.config`, `settings.controller`, `currency`, `pagination`, `ledger-date`, `amount-input`, `mysql-errors`, `body-reference-errors`, `occurrence-generator`, `occurrence-response`, `account-fields`), the shared `entities/` folder and `dto/field-validators.ts`.
- `account-types/provider-bill-rescale.ts` and `dto/provider-expense-details.dto.ts`: they belong to `account-types`, not to this concern.
- `dto/pay-occurrence.dto.ts`, `payment-body.ts`, `bill-schedule.ts`, `bill-shared.ts`, `bill-payment.writer.ts` and `bill-payment-undo.ts`: the provider-bill files import them, but they belong to `bills/` and move in #317. Until then, import them from the Bank root.

### Imports to rewrite
Found on `main` at `19f7ec0`; search again after #313, #314 and #315 merge, because those change some of these files too.

- In the moved files: imports of the Bank root, `entities/` and `core/` gain one `../`.
- In other source files: `bank.module`, `bank-module.loader`, `bank-routes.module`, `bill-history.service`, `bill-schedule`, `bill-payment.writer` and `account-types/provider-expense-account.handler`.
- `jest.mock` paths in 56 files under `tests/`, all for `provider-bills-summary.query.js`. `yarn typecheck` does not catch a stale one; it only fails when the tests run.
- Plain imports in the four unit specs of `tests/bank/provider-bills/`, in `tests/bank/support/in-memory-bank-repos.ts` and `in-memory-provider-bills-summary.query.ts`, and in the integration specs `provider-bills`, `provider-bills-summary`, `bills-calendar` and `bill-payments.races`.

### Rules
- Use `git mv`, so every move shows up as a rename (git's default 50% threshold), not as a delete plus an add. The 90% similarity used in the earlier sub-issues is not reachable here: rewriting the imports alone leaves 7 of the 14 files between 77% and 89% (lowest: `provider-bill-payments.controller.ts`). Change nothing but import paths in the moved files.
- Every spec of a moved file must sit in `tests/bank/provider-bills/` (the mirror rule). They already do, so no spec is expected to move.
- Lazy-loading boundary: controllers and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.
- Docs: no page outside `docs/agents/issues/` and `docs/agents/plans/` names a moved source path today. Search again before finishing, and update any that does.

## Benefits
Provider-bill sources mirror their tests, files are easier to find, and `bills/` (#317) can move next.
