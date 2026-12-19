# Issue: Move Bank transfer and transfer-link test support into support/transfers and support/transfer-links

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move 6 files from `backend/tests/bank/support/` into `support/transfers/` and `support/transfer-links/`. Only file locations and the paths that point to them change.

**Blocked by #353** (`support/transactions/`, also part of #348): `build-transfer-pair.ts` imports `build-transaction-writers.ts`, which #353 moves. The other helpers it depends on, in `support/reconciliations/`, were already moved by #352.

Responsible agent: **backend**.

## Files to move

To `backend/tests/bank/support/transfers/`:

- `build-transfer-pair.ts`
- `transfer-locks-e2e.ts`
- `transfer-pair.helpers.ts`
- `transfers-e2e.ts`

To `backend/tests/bank/support/transfer-links/`:

- `build-transfer-link.ts`
- `transfer-links-e2e.ts`

If a matching helper was added since, apply the placement rule.

## Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

## Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`, and `'./build-bank-test-app.js'` becomes `'../build-bank-test-app.js'`. Paths between files in the same folder keep `./`.
- In the files that import them, add the folder: `'../support/build-transfer-pair.js'` becomes `'../support/transfers/build-transfer-pair.js'`.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

## Notes

- These helpers import from folders created by earlier sub-issues:
  - `build-transfer-pair.ts`: `'../reconciliations/build-reconciliation-services.js'` and `'../transactions/build-transaction-writers.js'`.
  - `build-transfer-link.ts`: `'../reconciliations/build-reconciliation-services.js'`.
  - `transfer-locks-e2e.ts`: `'../reconciliations/reconciliation-e2e.js'`.
- The in-memory doubles are still at the `support/` root (#355 moves them later), so their imports become `'../in-memory-….js'`. The `jest.requireActual('…/support/in-memory-transfer-counterpart.query.js')` calls in the specs do not change here: that file is a double, not a transfer helper.
- `transfer-links-e2e.ts` imports `transfers-e2e.ts`: the import becomes `'../transfers/transfers-e2e.js'`.

## Files that import them

16 files under `backend/tests/` when this issue was written:

- `bank/support/transfer-links-e2e.ts`
- `bank/support/transfer-pair.helpers.ts`
- `bank/transactions/transaction.service/transaction.service.linked-transfer.spec.ts`
- `bank/transfer-links/transfer-link.writer/transfer-link.writer.spec.ts`
- `bank/transfer-links/transfer-link.writer/transfer-link.writer.unlink.spec.ts`
- `bank/transfer-links/transfer-links.e2e-spec.ts`
- `bank/transfer-links/transfer-links.owner-matrix.e2e-spec.ts`
- `bank/transfer-links/transfer-links.rejections.e2e-spec.ts`
- `bank/transfers/transfer-locks/transfer-locks.delete.e2e-spec.ts`
- `bank/transfers/transfer-locks/transfer-locks.e2e-spec.ts`
- `bank/transfers/transfer-pair.writer/transfer-pair.writer.delete.spec.ts`
- `bank/transfers/transfer-pair.writer/transfer-pair.writer.spec.ts`
- `bank/transfers/transfer-pair.writer/transfer-pair.writer.update-concurrency.spec.ts`
- `bank/transfers/transfers.e2e-spec.ts`
- `bank/transfers/transfers.owner-matrix.e2e-spec.ts`
- `bank/transfers/transfers.rejections.e2e-spec.ts`

## Acceptance criteria

- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering.
