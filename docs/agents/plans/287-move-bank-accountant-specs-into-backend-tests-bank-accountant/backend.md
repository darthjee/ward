# Backend Plan: Move Bank accountant specs into backend/tests/bank/accountant/

Main plan: [plan.md](plan.md)

## Overview
Move the 7 accountant specs into `backend/tests/bank/accountant/` with `git mv` and add one `../`
to every relative specifier. No test content changes; no config changes.

## Context
- Part of Epic #277. #259 (move bank tests to `backend/tests/bank`) is merged, and the sibling moves
  `account-types/`, `accounts/`, `bills/`, `provider-bills/`, `transactions/` already exist and are
  the precedent (e.g. `tests/bank/transactions/transactions.e2e-spec.ts` uses
  `jest.mock('../../../src/bank/...', () => jest.requireActual('../support/...'))`).
- All 7 files exist at the `tests/bank/` root; `tests/bank/accountant/` does not exist yet. No
  unlisted accountant spec exists at the root: the three `src/bank/accountant*` sources
  (`accountant-charges.query.ts`, `accountant.controller.ts`, `accountant.service.ts`) are all
  covered by the listed specs. `support/accountant.fixtures.ts` and
  `support/in-memory-accountant-charges.query.ts` are support files and stay in `support/`.
- Configs already handle nested folders: `jest.config.mjs` (`roots: ['src','tests']`, regex on
  `spec|e2e-spec`, `.js` moduleNameMapper), `tsconfig.json` (`tests/**/*.ts`),
  `tsconfig.build.json` (only `src/**`, specs excluded), `eslint.config.mjs` (`**/*.ts` globs,
  `eslint src tests`). Nothing in docs, CI or the Makefile references these spec paths.

## Implementation Steps

### Step 1 — Move the files and rewrite relative specifiers
`git mv` each file from `backend/tests/bank/` to `backend/tests/bank/accountant/`, then add exactly
one `../` to every relative specifier. Keep the `.js` extensions. Change nothing else (no
`describe`/`it`/`expect`/fixture/comment edits). Expected specifier counts (73 total):

- `accountant-charges.query.spec.ts` (2): `./account.test-support.js` → `../account.test-support.js`;
  `../../src/bank/accountant-charges.query.js` → `../../../src/bank/accountant-charges.query.js`.
- `accountant-dtos.spec.ts` (4): all `../../src/...` → `../../../src/...`
  (`bank/dto/accountant-charges-query.dto.js` — a multi-line import ending around line 6 —,
  `bank/dto/mark-charges.dto.js`, `core/http/error-codes.js`,
  `core/validation/strict-validation.pipe.js`).
- `accountant.controller.spec.ts` (6): `./account.test-support.js` and
  `./bank-controllers.test-support.js` → `../…`; four `../../src/...` → `../../../src/...`
  (`bank/accountant.controller.js`, `bank/dto/accountant-charges-query.dto.js` (type import),
  `core/cache/cache-class.js`, `core/cache/cache-policy.decorator.js`).
- `accountant.service.spec.ts` (5): `./account.test-support.js` → `../account.test-support.js`;
  four `../../src/...` → `../../../src/...` (`bank/accountant-charges.query.js` (type),
  `bank/accountant.service.js`, `bank/dto/accountant-charges-query.dto.js` (type),
  `core/http/error-codes.js`).
- `accountant.mark.e2e-spec.ts` (19): 5 `./support/X` imports → `../support/X`
  (`accountant.fixtures.js`, `bank-e2e.js`, `build-bank-test-app.js`,
  `in-memory-accountant-charges.query.js`, `in-memory-bank-repos.js` (type)); 7
  `jest.mock('../../src/bank/<q>.js', …)` → `'../../../src/bank/<q>.js'`; 7
  `jest.requireActual('./support/in-memory-*.query.js')` → `'../support/…'`.
- `accountant.preview.e2e-spec.ts` (19): 5 `./support/X` imports → `../support/X`
  (`accountant.fixtures.js`, `bank-e2e.js`, `build-bank-test-app.js`, `in-memory-bank-repos.js`
  (type), `owner-matrix.js`); same 7 `jest.mock` + 7 `jest.requireActual` pairs (lines ~8–14).
- `accountant.transactions.e2e-spec.ts` (18): 4 `./support/X` imports → `../support/X`
  (`accountant.fixtures.js`, `bank-e2e.js`, `build-bank-test-app.js`, `in-memory-bank-repos.js`
  (type)); same 7 `jest.mock` + 7 `jest.requireActual` pairs (lines ~7–13).

The 7 mocked query modules in each e2e spec are `ledger`, `payment-generated`, `account-balances`
(→ `in-memory-ledger`), `provider-bills-summary`, `accountant-charges`, `reconciliation`,
`transfer-counterpart`. Review every changed mock line: a path that resolves to a different
existing file would silently swap the mock. After editing, grep the 7 moved files for `'\./` and
`'\.\./\.\./src` (without a third `../`) to confirm no specifier was missed.

### Step 2 — Verify parity
Before the move, record on `main` the suite/test counts and coverage percentages from
`yarn coverage`. After the move, confirm identical counts and percentages, and that lint,
typecheck and build pass, `dist/` has no test files, and `git diff -M --stat` shows only 7
renames whose hunks touch only `import` / `jest.mock` / `jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/accountant-charges.query.spec.ts` → `backend/tests/bank/accountant/accountant-charges.query.spec.ts` — move + specifiers
- `backend/tests/bank/accountant-dtos.spec.ts` → `backend/tests/bank/accountant/accountant-dtos.spec.ts` — move + specifiers
- `backend/tests/bank/accountant.controller.spec.ts` → `backend/tests/bank/accountant/accountant.controller.spec.ts` — move + specifiers
- `backend/tests/bank/accountant.mark.e2e-spec.ts` → `backend/tests/bank/accountant/accountant.mark.e2e-spec.ts` — move + specifiers/mocks
- `backend/tests/bank/accountant.preview.e2e-spec.ts` → `backend/tests/bank/accountant/accountant.preview.e2e-spec.ts` — move + specifiers/mocks
- `backend/tests/bank/accountant.service.spec.ts` → `backend/tests/bank/accountant/accountant.service.spec.ts` — move + specifiers
- `backend/tests/bank/accountant.transactions.e2e-spec.ts` → `backend/tests/bank/accountant/accountant.transactions.e2e-spec.ts` — move + specifiers/mocks

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend_integration` is unaffected (none of these files are `*.integration-spec.ts`).

## Notes
- Do not touch `support/`, root fixtures (`account.test-support.ts`,
  `bank-controllers.test-support.ts`), `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`.
  If any seems to need a change, the mapping is wrong: stop and revisit.
- Specs that merely mention the accountant (`ledger.query.spec.ts`, `org-roles.e2e-spec.ts`,
  `transactions.e2e-spec.ts`, `bank-module.loader.spec.ts`) stay where they are.
- No new endpoint or behaviour change: no security, data-access or cache review needed.
- Never run yarn on the host; always via `docker-compose run`.
