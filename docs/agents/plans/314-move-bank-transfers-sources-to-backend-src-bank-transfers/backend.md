# Backend Plan: Move bank transfers sources to backend/src/bank/transfers

Main plan: [plan.md](plan.md)

## Overview
Move 13 files with `git mv` and rewrite import paths in 10 other source files and in the tests,
including 37 `jest.mock` string paths. Only import and mock-path lines change.

## Context
Part of Epic #297, after `accountant/` (#310), `calendar/` (#311), `reconciliations/` (#312) and
`transfer-links/` (#313). Copy the pattern of the earlier moves (`git show b1befa5`, `git show 682adbd`).
`tests/bank/transfers/` already exists, so no spec moves.

**#312 and #313 must be merged first.** Both were still open when this plan was written. Before starting,
check that `backend/src/bank/reconciliations/` and `backend/src/bank/transfer-links/` exist on this branch
(merge `origin/main` if needed); if either does not, stop. The paths into those folders below are the ones
#312 and #313 plan to create, so confirm them in the merged code.

## Implementation Steps

### Step 1 — Move the sources and fix all imports
**Before changing anything**, run `yarn coverage` and `yarn test:integration` (commands in
[CI Checks](#ci-checks)) and note the suite and test counts of each, plus the coverage percentages. The
PR needs the before and after numbers.

Create `backend/src/bank/transfers/dto/` and `git mv` the 13 files listed in
[Files to Change](#files-to-change), keeping their names. Then fix the imports.

Inside the 12 files now in `transfers/`:

- Other moved files: unchanged (`./transfer-locks.js`, `./dto/create-transfer.dto.js`).
- Bank root files, `entities/` and `account-types/`: `./x.js` becomes `../x.js`.
- `transfer-description.ts`: `./dto/field-validators.js` becomes `../dto/field-validators.js`.
- Reconciliation files: `./reconciliations/x.js` becomes `../reconciliations/x.js`, in
  `transfer-locks`, `transfer-pair-guards`, `transfer-pair.writer` and `transfer.writer`.
- `transfer.service.ts`: `./transfer-links/transfer-link.writer.js` becomes
  `../transfer-links/transfer-link.writer.js`, and `./transfer-links/dto/link-transfer.dto.js` becomes
  `../transfer-links/dto/link-transfer.dto.js`.
- Core: `../core/…` becomes `../../core/…`.

Inside `transfers/dto/create-transfer.dto.ts`, `./field-validators.js` becomes
`../../dto/field-validators.js` and `../../core/…` becomes `../../../core/…`.

In the source files that import them:

- `bank.module.ts`: `TransferCounterpartQuery`, `TransferDestinationResolver`, `TransferPairWriter`,
  `TransferService`, `TransferWriter`, and the `export { TransferService }` re-export.
- `bank-module.loader.ts` (`import type` of `TransferService`) and `bank-routes.module.ts`
  (`TransfersController`).
- `transaction.service.ts`, `transaction.writer.ts`, `transaction-response.ts` and
  `bill-payment-undo-locks.ts`: `./x.js` becomes `./transfers/x.js`.
- `transfer-links/{transfer-links.controller,transfer-link.writer,counterpart-transaction.resolver}.ts`:
  `../x.js` becomes `../transfers/x.js`.

In the tests, keep the `../` prefixes, since no test file moves:

- `src/bank/<file>.js` becomes `src/bank/transfers/<file>.js`, and `src/bank/dto/create-transfer.dto.js`
  becomes `src/bank/transfers/dto/create-transfer.dto.js`.
- Apply this to string paths too: the first argument of the 37
  `jest.mock('…/src/bank/transfer-counterpart.query.js', …)` calls, and the `jest.requireActual` (plus two
  type imports) in `support/in-memory-transfer-counterpart.query.ts`. Leave the mocks' second argument
  (`support/in-memory-transfer-counterpart.query.js`) alone.

`import/order` is alphabetical and an error, so the new paths may need reordering. Run
`docker-compose run --rm ward_tests yarn lint_fix`, then check that the diff holds only import and
mock-path lines.

Keep every `import type` as it is. `transfers.controller.ts` and `bank-routes.module.ts` must gain no
value import of a service, writer or query, or the lazy `BankModule` would load at boot.

Do not touch comments, formatting or code in the moved files, so Git keeps detecting renames.

### Step 2 — Verify
1. No transfers source is left flat; this prints nothing:

   ```bash
   ls backend/src/bank/*.ts backend/src/bank/dto/*.ts | grep -E "/(transfer|create-transfer)"
   ```

2. No old path is left in code or docs, `jest.mock` strings included; this prints nothing:

   ```bash
   git grep -nE "src/bank/(dto/)?(transfers\.controller|transfer\.|transfer-(body|conflicts|counterpart|description|destination|locks|pair|response)|create-transfer\.dto)" -- backend docs ':!docs/agents/issues' ':!docs/agents/plans'
   ```

3. After committing, `git diff -M --summary origin/main...HEAD` shows 13 renames. Expected similarity:
   `transfers.controller.ts` about 70%, `transfer-pair-guards.ts` about 76%,
   `transfer-destination.resolver.ts` and `create-transfer.dto.ts` about 88%, `transfer.service.ts` and
   `transfer.writer.ts` about 89%, the other seven about 90% or more.
4. `yarn typecheck`, `yarn lint`, `yarn build`, `yarn coverage` and `yarn test:integration` pass, with the
   same suite and test counts as the baseline and no drop in coverage.
5. `tests/bank/bank-lazy-loading.e2e-spec.ts` passes (part of `yarn coverage`).

Record both sets of counts in the PR description.

## Files to Change
- `backend/src/bank/{transfers.controller,transfer.service,transfer.writer,transfer-body,transfer-conflicts,transfer-counterpart.query,transfer-description,transfer-destination.resolver,transfer-locks,transfer-pair-guards,transfer-pair.writer,transfer-response}.ts` — move to `backend/src/bank/transfers/`, fix imports
- `backend/src/bank/dto/create-transfer.dto.ts` — move to `backend/src/bank/transfers/dto/`, fix imports
- `backend/src/bank/{bank.module,bank-module.loader,bank-routes.module}.ts` — import paths
- `backend/src/bank/{transaction.service,transaction.writer,transaction-response,bill-payment-undo-locks}.ts` — import paths
- `backend/src/bank/transfer-links/{transfer-links.controller,transfer-link.writer,counterpart-transaction.resolver}.ts` — import paths
- `backend/tests/bank/**/*.e2e-spec.ts` — `jest.mock` path in 37 files: 35 in the concern folders, plus `org-roles.e2e-spec.ts` and `bank-lazy-loading.e2e-spec.ts` at the root
- `backend/tests/bank/transfers/*.spec.ts` (unit specs), `backend/tests/bank/bank-module.loader.spec.ts` and `backend/tests/bank/transactions/transaction-response.spec.ts` — import paths
- `backend/tests/bank/support/{build-transaction-writers,in-memory-transfer-counterpart.query}.ts` — import paths and `jest.requireActual`
- `backend/tests/database/integration/{transfer-counterpart,transfer-links,transfer-pair}.integration-spec.ts` — import paths

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Never run `yarn` on the host; use the commands above.
- `yarn typecheck` does not check `jest.mock` strings, so rely on the Step 2 search as well as the suites.
- `transfer-pair.writer.ts` has 295 lines and `max-lines` warns above 300: do not wrap its imports onto
  extra lines.
- `transaction-*`, `payment-generated.query`, `bill-*` and `account*` files stay at the Bank root for
  later sub-issues; #315 (`transactions/`) comes next. `tests/bank/support/` is not split by concern.
- If a file clearly has a better owner, it may move elsewhere, provided the PR records the change.
- No doc names a moved file's path, so no doc change is expected. The notes about the flat `src/bank/`
  in `docs/agents/modules/bank.md` and `docs/agents/contributing.md` are left for the last sub-issue
  of #297 (`accounts/`).
