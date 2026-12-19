# Issue: Move Bank transaction test support into support/transactions

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move 4 files from `backend/tests/bank/support/` into `support/transactions/`. Only file locations and the paths that point to them change.

The blocking sub-issue #352 (`support/reconciliations/`) is merged, so this issue is ready to start.

Responsible agent: **backend**.

## Files to move

To `backend/tests/bank/support/transactions/`:

- `build-transaction-writers.ts`
- `transaction-locks-e2e.ts`
- `transaction-service-setup.ts`
- `transactions-e2e.ts`

No other matching helper exists on `main` as of #352. If one was added since, apply the placement rule.

## Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

## Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`, and `'./build-bank-test-app.js'` becomes `'../build-bank-test-app.js'`. Paths between files in the same folder keep `./`.
- In the files that import them, add the folder: `'../support/build-transaction-writers.js'` becomes `'../support/transactions/build-transaction-writers.js'`.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

## Notes

- `transaction-locks-e2e.ts` imports `'./reconciliations/reconciliation-e2e.js'`: it becomes `'../reconciliations/reconciliation-e2e.js'`.
- `lock-states-e2e.ts` and the `in-memory-*` doubles stay at the `support/` root here; the moved files import them with `'../'`. The doubles move in #355.
- `build-transfer-pair.ts`, still at the `support/` root, imports `build-transaction-writers.ts`: its import becomes `'./transactions/build-transaction-writers.js'`. That file itself moves in #354.
- `transaction-service-setup.ts` and `build-transaction-writers.ts` move together, so the import between them keeps `./`.
- `docs/agents/modules/bank.md` already describes `support/transactions/`, so no docs change is needed.

## Files that import them

13 files under `backend/tests/` (checked again on `main` after #352):

- `bank/support/build-transfer-pair.ts`
- `bank/support/transaction-service-setup.ts`
- `bank/transactions/transaction-locks.concurrency.e2e-spec.ts`
- `bank/transactions/transaction-locks.e2e-spec.ts`
- `bank/transactions/transaction.service/transaction.service.ledger.spec.ts`
- `bank/transactions/transaction.service/transaction.service.linked-transfer.spec.ts`
- `bank/transactions/transaction.service/transaction.service.update-locks.spec.ts`
- `bank/transactions/transaction.service/transaction.service.update.spec.ts`
- `bank/transactions/transaction.service/transaction.service.write.spec.ts`
- `bank/transactions/transaction.writer.spec.ts`
- `bank/transactions/transactions.e2e-spec.ts`
- `bank/transactions/transactions.ledger.e2e-spec.ts`
- `bank/transactions/transactions.not-found.e2e-spec.ts`

## Acceptance criteria

- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering.
