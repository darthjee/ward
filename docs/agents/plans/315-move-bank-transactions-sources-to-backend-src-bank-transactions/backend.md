# Backend Plan: Move bank transactions sources to backend/src/bank/transactions

Main plan: [plan.md](plan.md)

## Overview
Move 9 files with `git mv` and rewrite import paths in 9 other source files and in the tests, including
the `jest.mock` string paths in 56 test files. Only import and mock-path lines change, plus one doc line.

## Context
Part of Epic #297, after `accountant/` (#310), `calendar/` (#311), `reconciliations/` (#312),
`transfer-links/` (#313) and `transfers/` (#314). Copy the pattern of the earlier moves
(`git show b1befa5`, `git show 682adbd`, `git show 19f7ec0`). `tests/bank/transactions/` already exists,
so no spec moves.

**#313 and #314 must be merged first.** Both were still open when this plan was written. Before starting,
check that `backend/src/bank/transfer-links/` and `backend/src/bank/transfers/` exist on this branch
(merge `origin/main` if needed); if either does not, stop. The paths into those folders below are the ones
#313 and #314 plan to create, so confirm them in the merged code.

## Implementation Steps

### Step 1 — Move the sources and fix all references
**Before changing anything**, run `yarn coverage` and `yarn test:integration` (commands in
[CI Checks](#ci-checks)) and note the suite and test counts of each, plus the coverage percentages. The
PR needs the before and after numbers.

Create `backend/src/bank/transactions/dto/` and `git mv` the 9 files listed in
[Files to Change](#files-to-change), keeping their names. Then fix the imports.

Inside the 7 files now in `transactions/`:

- Other moved files: unchanged (`./ledger.query.js`, `./dto/create-transaction.dto.js`). This includes
  the `export type { TransactionEdit }` re-export in `transaction.writer.ts`.
- Bank root files, `entities/` and `account-types/`: `./x.js` becomes `../x.js`.
- Reconciliation files: `./reconciliations/x.js` becomes `../reconciliations/x.js`, in
  `transaction.writer`, `transaction-response`, `transaction-edit-rules` and `ledger.query`.
- Transfer files: `./transfers/x.js` becomes `../transfers/x.js`, in `transaction.service`
  (`transfer-conflicts`, `transfer-counterpart.query`, `transfer-pair.writer`), `transaction.writer`
  (`transfer-counterpart.query`, `transfer-pair.writer`) and `transaction-response` (`transfer-response`).
- Core: `../core/…` becomes `../../core/…`.

Inside the 2 files now in `transactions/dto/`, `./field-validators.js` becomes
`../../dto/field-validators.js` and `../../core/…` becomes `../../../core/…`.

In the source files that import them:

- `bank.module.ts`: `LedgerQuery`, `PaymentGeneratedQuery`, `TransactionService`, `TransactionWriter`,
  and the `export { TransactionService }` re-export.
- `bank-module.loader.ts` (`import type` of `TransactionService`) and `bank-routes.module.ts`
  (`TransactionsController`).
- `accountant/accountant.service.ts` (`transaction-response`), `transfer-links/transfer-link.writer.ts`
  (`payment-generated.query`, `transaction-edit-rules`, `transaction-response`) and
  `transfers/{transfer.writer,transfer-pair.writer,transfer-pair-guards,transfer-response}.ts`:
  `../x.js` becomes `../transactions/x.js`.

In the tests, keep the `../` prefixes, since no test file moves:

- `src/bank/<file>.js` becomes `src/bank/transactions/<file>.js`, and
  `src/bank/dto/{create,update}-transaction.dto.js` becomes
  `src/bank/transactions/dto/{create,update}-transaction.dto.js`.
- Apply this to string paths too: the first argument of `jest.mock('…/src/bank/ledger.query.js', …)` in 56
  files and of `jest.mock('…/src/bank/payment-generated.query.js', …)` in 21 of them. Leave the second
  argument (`support/in-memory-*.query.js`) alone, and leave the neighbouring
  `src/bank/account-balances.query.js` mocks alone: that file moves with `accounts/`.

In `docs/agents/modules/auth/organizations/owner-context.md`, change `bank/payment-generated.query.ts` to
`bank/transactions/payment-generated.query.ts`.

`import/order` is alphabetical and an error, so the new paths may need reordering. Run
`docker-compose run --rm ward_tests yarn lint_fix`, then check that the diff holds only import and
mock-path lines, plus the doc line.

Keep every `import type` as it is. `transactions.controller.ts` and `bank-routes.module.ts` must gain no
value import of a service, writer or query, or the lazy `BankModule` would load at boot. The controller's
DTO imports are value imports today and stay so.

Do not touch comments, formatting or code in the moved files, so Git keeps detecting renames.

### Step 2 — Verify
1. No transactions source is left flat; this prints nothing:

   ```bash
   ls backend/src/bank/*.ts backend/src/bank/dto/*.ts | grep -E "/(transactions?[.-]|ledger\.query|payment-generated|(create|update)-transaction)"
   ```

2. No old path is left in code or docs, `jest.mock` strings included; this prints nothing:

   ```bash
   git grep -nE "bank/(dto/)?(transactions\.controller|transaction\.(service|writer)|transaction-(response|edit-rules)|ledger\.query|payment-generated\.query|(create|update)-transaction\.dto)" -- backend docs ':!docs/agents/issues' ':!docs/agents/plans'
   ```

3. After committing, `git diff -M --summary origin/main...HEAD` shows 9 renames. Expected similarity:
   `transactions.controller.ts` and `update-transaction.dto.ts` about 85%, `create-transaction.dto.ts`
   about 87%, `transaction-edit-rules.ts` about 89%, the other five about 90% or more.
4. `yarn typecheck`, `yarn lint`, `yarn build`, `yarn coverage` and `yarn test:integration` pass, with the
   same suite and test counts as the baseline and no drop in coverage.
5. `tests/bank/bank-lazy-loading.e2e-spec.ts` passes (part of `yarn coverage`).

Record both sets of counts in the PR description.

## Files to Change
- `backend/src/bank/{transactions.controller,transaction.service,transaction.writer,transaction-response,transaction-edit-rules,ledger.query,payment-generated.query}.ts` — move to `backend/src/bank/transactions/`, fix imports
- `backend/src/bank/dto/{create,update}-transaction.dto.ts` — move to `backend/src/bank/transactions/dto/`, fix imports
- `backend/src/bank/{bank.module,bank-module.loader,bank-routes.module}.ts` — import paths
- `backend/src/bank/accountant/accountant.service.ts` — import path
- `backend/src/bank/transfer-links/transfer-link.writer.ts` — import paths
- `backend/src/bank/transfers/{transfer.writer,transfer-pair.writer,transfer-pair-guards,transfer-response}.ts` — import paths
- `backend/tests/bank/**/*.ts` — `jest.mock` paths in 56 files: 53 in the concern folders, plus `org-roles.e2e-spec.ts`, `settings.e2e-spec.ts` and `bank-lazy-loading.e2e-spec.ts` at the root
- `backend/tests/bank/transactions/{ledger.query,payment-generated.query,transaction-dtos,transaction-response,transaction.service.write,transactions.controller}.spec.ts` — import paths
- `backend/tests/bank/bank-module.loader.spec.ts` and `backend/tests/bank/transfers/{transfer-pair.writer,transfer-pair.writer.update-concurrency}.spec.ts` — import paths
- `backend/tests/bank/support/{build-transaction-writers,build-transfer-pair,in-memory-ledger.query,transaction-service-setup,transfer-pair.helpers}.ts` — import paths
- `backend/tests/database/integration/{ledger,payment-generated,reconciliation.balances,transfer-links,transfer-pair}.integration-spec.ts` — import paths
- `docs/agents/modules/auth/organizations/owner-context.md` — path of `payment-generated.query.ts`

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Never run `yarn` on the host; use the commands above.
- `yarn typecheck` does not check `jest.mock` strings, so rely on the Step 2 search as well as the suites.
- The file counts were taken before #313 and #314 merged. Treat the Step 2 searches, not the counts, as
  the check that nothing was missed.
- `transfer-pair.writer.ts` has 295 lines and `max-lines` warns above 300: do not wrap its imports onto
  extra lines.
- `account*`, `bill-*` and the cross-concern files (`pagination`, `currency`, `amount-input`,
  `ledger-date`, `dto/field-validators`) stay at the Bank root; #316 (`provider-bills/`) comes next.
  `tests/bank/support/` is not split by concern.
- If a file clearly has a better owner, it may move elsewhere, provided the PR records the change.
- The notes about the flat `src/bank/` in `docs/agents/modules/bank.md` and
  `docs/agents/contributing.md` are left for the last sub-issue of #297 (`accounts/`).
