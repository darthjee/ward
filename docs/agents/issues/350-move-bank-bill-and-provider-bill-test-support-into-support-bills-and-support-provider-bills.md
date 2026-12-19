# Issue: Move Bank bill and provider-bill test support into support/bills and support/provider-bills

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move 7 files from `backend/tests/bank/support/` into `support/bills/` and `support/provider-bills/`. Only file locations and the paths that point to them change.

Not blocked by any other sub-issue of the Epic. #349 (`accounts/` and `account-types/`) is already merged and is the precedent to follow.

Responsible agent: **backend**.

## Files to move

To `backend/tests/bank/support/bills/`:

- `bill-payment-writer.fake-database.ts`
- `bill-payments-setup.ts`
- `bill-payments.fixtures.ts`
- `bill-payments.repo-queries.ts`
- `bills.fixtures.ts`
- `bills.repo-queries.ts`

To `backend/tests/bank/support/provider-bills/`:

- `provider-bills-e2e.ts`

If a matching helper was added since, apply the placement rule.

## Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

## Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`, and imports of files that stay at the `support/` root, such as `'./build-bank-test-app.js'`, `'./bank-e2e.js'` and `'./in-memory-bank-repos.js'`, become `'../…'`. The in-memory doubles move later, in their own sub-issue. Paths between files in the same folder keep `./`.
- In the files that import them, add the folder: `'../support/bill-payment-writer.fake-database.js'` becomes `'../support/bills/bill-payment-writer.fake-database.js'`.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

## Notes

- Two specs in `backend/tests/bank/bills/bill-payment.writer/` mention `support/bill-payment-writer.fake-database.ts` in a comment. Update the path to `support/bills/bill-payment-writer.fake-database.ts`.
- `bill-payments-setup.ts` is used only by the MySQL-backed integration specs, so `yarn test:integration` is what proves its move.
- No documentation change is needed: #349 already described the folders and the placement rule in `docs/agents/modules/bank.md` and `docs/agents/contributing.md`, and the one mention of a moved file there (`bill-payments-setup.ts`) is by name, without a path.

## Files that import them

18 files under `backend/tests/` when this issue was written:

- `bank/bills/bill-payment-transfers.e2e-spec.ts`
- `bank/bills/bill-payment.writer/bill-payment.writer.spec.ts`
- `bank/bills/bill-payment.writer/bill-payment.writer.undo-locks.spec.ts`
- `bank/bills/bill-payments.history.e2e-spec.ts`
- `bank/bills/bill-payments.pay-races.e2e-spec.ts`
- `bank/bills/bill-payments.pay.e2e-spec.ts`
- `bank/bills/bill-payments.per-bill.e2e-spec.ts`
- `bank/bills/bill-payments.races.integration-spec.ts`
- `bank/bills/bill-payments.undo.e2e-spec.ts`
- `bank/bills/bill-payments.writes.integration-spec.ts`
- `bank/bills/bills.crud.e2e-spec.ts`
- `bank/bills/bills.not-found.e2e-spec.ts`
- `bank/bills/bills.races.e2e-spec.ts`
- `bank/bills/bills.update.e2e-spec.ts`
- `bank/provider-bills/provider-bills.e2e-spec.ts`
- `bank/provider-bills/provider-bills.not-found.e2e-spec.ts`
- `bank/provider-bills/provider-bills.update.e2e-spec.ts`
- `bank/support/bills.repo-queries.ts`

## Acceptance criteria

- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering, plus the two comment updates above.
