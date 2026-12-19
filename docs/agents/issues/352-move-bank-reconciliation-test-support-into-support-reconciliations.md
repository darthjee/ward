# Issue: Move Bank reconciliation test support into support/reconciliations

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move 4 files from `backend/tests/bank/support/` into `support/reconciliations/`. Only file locations and the paths that point to them change.

Not blocked by any other sub-issue of the Epic.

Responsible agent: **backend**.

## Problem

The reconciliation test helpers still sit in the flat `backend/tests/bank/support/` root, while the account, account-type, bill, provider-bill, calendar and accountant helpers already moved to their concern folders (#349, #350, #351).

## Expected Behavior

- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering.

## Solution

### Files to move

To `backend/tests/bank/support/reconciliations/`:

- `build-reconciliation-services.ts`
- `reconciliation-e2e.ts`
- `reconciliation-seed.ts`
- `reconciliation-service.helpers.ts`

If a matching helper was added since, apply the placement rule.

### Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

### Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`, and `'./build-bank-test-app.js'` becomes `'../build-bank-test-app.js'`. Paths between files in the same folder keep `./`.
- In the files that import them, add the folder: `'../support/build-reconciliation-services.js'` becomes `'../support/reconciliations/build-reconciliation-services.js'`.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

### Notes

- Support files that stay behind also import these helpers (`lock-states-e2e.ts`, `transaction-locks-e2e.ts`, `transfer-locks-e2e.ts`, `build-transfer-pair.ts`, `build-transfer-link.ts`): update their imports too.
- `reconciliation-seed.ts` is used only by the MySQL-backed integration specs, so `yarn test:integration` is what proves its move.
- The specs in `bank/reconciliations/reconciliation.service/` are one level deeper: their path becomes `'../../support/reconciliations/…'`.
- The in-memory doubles move later, in #355. Until then the moved files import them as `'../in-memory-….js'`.
- No documentation change: the Tests section of `docs/agents/modules/bank.md` already describes `support/reconciliations/` (done in #349).

### Files that import them

20 files under `backend/tests/` when this issue was written:

- `bank/accounts/account-reconciliation-locks.e2e-spec.ts`
- `bank/bills/bill-payment-undo-locks.e2e-spec.ts`
- `bank/reconciliations/reconciliation-bounds.e2e-spec.ts`
- `bank/reconciliations/reconciliation-lifecycle.e2e-spec.ts`
- `bank/reconciliations/reconciliation-ticks.e2e-spec.ts`
- `bank/reconciliations/reconciliation.balances.integration-spec.ts`
- `bank/reconciliations/reconciliation.query.integration-spec.ts`
- `bank/reconciliations/reconciliation.service/reconciliation.service.finish.spec.ts`
- `bank/reconciliations/reconciliation.service/reconciliation.service.spec.ts`
- `bank/reconciliations/reconciliation.service/reconciliation.service.tick.spec.ts`
- `bank/reconciliations/reconciliations.access.e2e-spec.ts`
- `bank/reconciliations/reconciliations.e2e-spec.ts`
- `bank/support/build-transfer-link.ts`
- `bank/support/build-transfer-pair.ts`
- `bank/support/lock-states-e2e.ts`
- `bank/support/reconciliation-service.helpers.ts`
- `bank/support/transaction-locks-e2e.ts`
- `bank/support/transfer-locks-e2e.ts`
- `bank/transactions/transaction.writer.spec.ts`
- `bank/transactions/transactions.ledger.e2e-spec.ts`

## Benefits

- The reconciliation helpers are found in one folder, named like the spec and source folders.
- Unblocks #353 (`support/transactions/`), and through it #354 and #355.
