# Backend Plan: Move bank transfer-links sources to backend/src/bank/transfer-links

Main plan: [plan.md](plan.md)

## Overview
Move 4 files with `git mv` and rewrite import paths in 3 other source files and 5 test files. Only
import lines (paths and their order) change.

## Context
Part of Epic #297, after `accountant/` (#310), `calendar/` (#311) and `reconciliations/` (#312). Copy
the pattern of the earlier moves (`git show b1befa5`, `git show 682adbd`).
`tests/bank/transfer-links/` already exists, so no spec moves.

**#312 must be merged first.** It was still open when this plan was written. Before starting, check that
`backend/src/bank/reconciliations/` exists on this branch (merge `origin/main` if needed); if it does
not, stop. The `reconciliations/` paths below are the ones #312 plans to create, so confirm them in the
merged code.

## Implementation Steps

### Step 1 — Move the sources and fix all imports
**Before changing anything**, run `yarn coverage` and `yarn test:integration` (commands in
[CI Checks](#ci-checks)) and note the suite and test counts of each, plus the coverage percentages. The
PR needs the before and after numbers.

Create `backend/src/bank/transfer-links/dto/` and `git mv` the 4 files, keeping their names. Then fix
the imports.

Inside the 3 files now in `transfer-links/`:

- Other moved files: unchanged (`./counterpart-transaction.resolver.js`, `./dto/link-transfer.dto.js`).
- Bank root files and entities: `./x.js` becomes `../x.js`, `./entities/x.js` becomes
  `../entities/x.js`.
- Reconciliation files: `./reconciliations/x.js` becomes `../reconciliations/x.js`. They are
  `reconciliation-conflicts`, `reconciliation-guards` and `reconciliation.query` in the writer, and
  `reconciliation-guards` in the resolver.
- Core: `../core/…` becomes `../../core/…`.

Inside `transfer-links/dto/link-transfer.dto.ts`, `./field-validators.js` becomes
`../../dto/field-validators.js`.

In the files that import them:

- `bank.module.ts`: `CounterpartTransactionResolver` and `TransferLinkWriter` (no re-export to change).
- `bank-routes.module.ts`: `TransferLinksController`.
- `transfer.service.ts`: `LinkTransferDto` (keep `import type`) and `TransferLinkWriter`.
- Tests: `src/bank/<file>` becomes `src/bank/transfer-links/<file>`, and
  `src/bank/dto/link-transfer.dto.js` becomes `src/bank/transfer-links/dto/link-transfer.dto.js`. Keep
  the `../` prefixes, since no test file moves.

`import/order` is alphabetical and an error, so the new paths may need reordering. Run
`docker-compose run --rm ward_tests yarn lint_fix`, then check that the diff holds only import lines.

Keep every `import type` as it is. `transfer-links.controller.ts` and `bank-routes.module.ts` must gain
no value import of a service, writer or query, or the lazy `BankModule` would load at boot.

Do not touch comments, formatting or code in the moved files, so Git keeps detecting renames.

### Step 2 — Verify
1. No transfer-links source is left flat; this prints nothing:

   ```bash
   ls backend/src/bank/*.ts backend/src/bank/dto/*.ts | grep -E "transfer-link|link-transfer|counterpart-transaction"
   ```

2. No old path is left in code or docs; this prints nothing:

   ```bash
   git grep -nE "src/bank/(dto/)?(transfer-links\.controller|transfer-link\.writer|counterpart-transaction\.resolver|link-transfer\.dto)" -- backend docs ':!docs/agents/issues' ':!docs/agents/plans'
   ```

3. After committing, `git diff -M --summary origin/main...HEAD` shows 4 renames:
   `transfer-links.controller.ts` at about 79%, `link-transfer.dto.ts` at about 86%, and the other two at
   about 90% or more.
4. `yarn typecheck`, `yarn lint`, `yarn build`, `yarn coverage` and `yarn test:integration` pass, with the
   same suite and test counts as the baseline and no drop in coverage.
5. `tests/bank/bank-lazy-loading.e2e-spec.ts` passes (part of `yarn coverage`).

Record both sets of counts in the PR description.

## Files to Change
- `backend/src/bank/{transfer-links.controller,transfer-link.writer,counterpart-transaction.resolver}.ts` — move to `backend/src/bank/transfer-links/`, fix imports
- `backend/src/bank/dto/link-transfer.dto.ts` — move to `backend/src/bank/transfer-links/dto/`, fix import
- `backend/src/bank/{bank.module,bank-routes.module,transfer.service}.ts` — import paths
- `backend/tests/bank/transfer-links/{counterpart-transaction.resolver,link-transfer-dtos,transfer-links.controller}.spec.ts` — import paths
- `backend/tests/bank/support/build-transfer-link.ts` — import paths
- `backend/tests/database/integration/transfer-links.integration-spec.ts` — import paths

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Never run `yarn` on the host; use the commands above.
- No `jest.mock` path names a moved file. The many mocks of `transfer-counterpart.query.js` are for a
  transfers file (#314), which stays at the Bank root despite the similar name.
- `transfer.service.ts` and the transfer helpers the writer uses also stay for #314.
- No doc names a moved file's path, so no doc change is expected. The notes about the flat `src/bank/`
  in `docs/agents/modules/bank.md` and `docs/agents/contributing.md` are left for #318.
