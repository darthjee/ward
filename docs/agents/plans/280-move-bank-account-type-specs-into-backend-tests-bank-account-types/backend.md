# Backend Plan: Move Bank account-type specs into backend/tests/bank/account-types/

Main plan: [plan.md](plan.md)

## Overview
Part of Epic #277. Move the 18 account-type specs into `backend/tests/bank/account-types/`. Only
directories and relative specifiers change. #279 (commit `0c81540`, `accounts/`) is the precedent:
the same `../` rewrite, plus an import reorder that `import/order` requires.

## Context
- All 18 listed files exist in `backend/tests/bank/`. `account-types/` does not exist yet.
- No moving spec imports another moving spec, and no non-moving file imports a moving spec. So every
  relative specifier follows the "add exactly one `../`" rule, with no exceptions.
- Specifier kinds in the moving files:
  - Source: `../../src/bank/...` becomes `../../../src/bank/...`. This covers `account-types/*`,
    `dto/*-details.dto.js`, `entities/*.entity.js` and `ledger-date.js`. No file imports `src/core/`.
  - Harness and doubles: `./support/<x>.js` becomes `../support/<x>.js`. This covers
    `account-type-e2e`, `account-type-scenarios`, `account-type-validation`, `bank-e2e`,
    `build-bank-test-app`, `in-memory-bank-repos`, `in-memory-ledger.query`,
    `in-memory-provider-bills-summary.query`, `in-memory-transfer-counterpart.query`, `owner-matrix`,
    and the per-type `*.fixtures` files.
  - Shared root fixture: `./account.test-support.js` becomes `../account.test-support.js`. Only
    `account-type.registry.spec.ts` and the three `*-account.handler.spec.ts` files use it. No file
    uses `./bank-controllers.test-support.js`.
  - Mocks: 8 e2e specs (`debt-accounts*`, `investment-accounts*`, `provider-expense-accounts*`) each
    have 4 `jest.mock` / `jest.requireActual` lines, for `ledger.query`, `account-balances.query`,
    `provider-bills-summary.query` and `transfer-counterpart.query`. `schedule-fields.e2e-spec.ts`
    has 3, with no `transfer-counterpart`. Both halves of each line change: the `src` module path
    and the `./support/...` double path.
- No config change is needed. `jest.config.mjs` uses `roots: ['src','tests']` with a recursive
  `testRegex`, `tsconfig.json` includes `tests/**/*.ts`, `tsconfig.build.json` builds only `src/`,
  and the ESLint spec overrides use `**/`.

## Implementation Steps

### Step 1 — Move the files and rewrite specifiers
Create `backend/tests/bank/account-types/`. `git mv` each of the 18 files into it. In each moved file,
prefix one `../` to every relative specifier in `import` / `export ... from` statements (including
multi-line `} from '...'` ones) and in every `jest.mock(...)` / `jest.requireActual(...)` path. Keep
the `.js` extension. Change nothing else: no `describe`, `it`, `expect`, fixture or comment edits.
Check each changed mock line against the file it now resolves to: it must still be the same
`src/bank/*.query.js` module and the same `support/in-memory-*.js` double.

Commit this step on its own, as #279 did.

### Step 2 — Reorder imports for lint, then verify
After the rewrite, `import/order` wants the `../support/...` and `../account.test-support.js`
imports after the `../../../src/...` lines. Today the `./` imports sit first. Run `yarn lint_fix`
through docker, or reorder by hand, in every moved file that imports `support/` or
`account.test-support` (expected 14). The src-only specs `rate.spec.ts`,
`schedule-fields.spec.ts`, `investment-details.spec.ts` and `provider-expense-details.spec.ts`
should be unaffected. Make sure the reorder only moves import lines and changes no content.
Commit it as a separate commit, then run the verification commands below.

Compare `yarn test` suite and test counts, and the coverage percentages, against `main` before
the change. `git diff -M --stat main` must show 18 renames and nothing else.

## Files to Change
`git mv` from `backend/tests/bank/` to `backend/tests/bank/account-types/`, then rewrite specifiers
and reorder imports:
- `account-type.registry.spec.ts`
- `debt-account.handler.spec.ts`
- `debt-account.handler.update.spec.ts`
- `debt-accounts.e2e-spec.ts`
- `debt-accounts.validation.e2e-spec.ts`
- `investment-account.handler.spec.ts`
- `investment-accounts.e2e-spec.ts`
- `investment-accounts.validation.e2e-spec.ts`
- `investment-details.spec.ts`
- `provider-expense-account.handler.spec.ts`
- `provider-expense-accounts.bills-summary.e2e-spec.ts`
- `provider-expense-accounts.e2e-spec.ts`
- `provider-expense-accounts.schedule.e2e-spec.ts`
- `provider-expense-accounts.validation.e2e-spec.ts`
- `provider-expense-details.spec.ts`
- `rate.spec.ts`
- `schedule-fields.e2e-spec.ts`
- `schedule-fields.spec.ts`

Do not touch `support/`, the other root files, `jest.config.mjs`, `tsconfig*.json` or
`eslint.config.mjs`.

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build`, then confirm `dist/` has no
  test files (CI job: `backend_build`)
- `backend_integration` runs only `*.integration-spec.ts`, so this change does not affect it.

## Notes
- `schedule-fields.e2e-spec.ts` is ambiguous. It sends requests to the generic `/accounts.json` and
  `/accounts/:id.json` routes, which belong to the accounts controller. By concern, and as the pair
  of `schedule-fields.spec.ts`, it fits `account-types/`. The issue lists it explicitly, so move it
  to `account-types/` and mention the ambiguity in the PR description.
- `transaction.service.write.spec.ts` and `transaction.writer.spec.ts` import account-type
  collaborators but test transactions, so they stay at the root.
- The import reorder is the only non-specifier change. It only reorders lines and alters no
  content, which matches #279.
- Never run `yarn` on the host. Always go through `docker-compose run`.
