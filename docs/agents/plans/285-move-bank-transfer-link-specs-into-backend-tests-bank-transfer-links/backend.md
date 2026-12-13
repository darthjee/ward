# Backend Plan: Move Bank transfer-link specs into backend/tests/bank/transfer-links/

Main plan: [plan.md](plan.md)

## Overview
Move the 8 transfer-link specs from `backend/tests/bank/` into the new subfolder
`backend/tests/bank/transfer-links/` with `git mv`, and add exactly one `../` to every relative
specifier. No test content, file names, support files or config change.

## Context
Part of Epic #277. Depends on #259 (merged). Sibling moves #279 (`accounts/`), #280
(`account-types/`) and #281 (`bills/`) are merged and used the same rewrite rules — e.g.
`bills/bills.crud.e2e-spec.ts` has
`jest.mock('../../../src/bank/ledger.query.js', () => jest.requireActual('../support/in-memory-ledger.query.js'))`.

Exploration (backend agent) confirmed:
- All 8 files currently sit at the root of `backend/tests/bank/`; `transfer-links/` does not exist yet.
- No other root spec tests the units under test (`src/bank/counterpart-transaction.resolver.ts`,
  `src/bank/transfer-link.writer.ts`, `src/bank/transfer-links.controller.ts`,
  `src/bank/dto/link-transfer.dto.ts`). The transfer specs (`transfer-*`, `transfers.*`,
  `transfer-counterpart.query.spec.ts`, `transfer-destination.resolver.spec.ts`,
  `transaction.service.linked-transfer.spec.ts`) stay at the root.
- Every relative specifier fits the issue's three patterns; there are no imports between the
  moved files, none into sibling subfolders, and no dynamic `import()` / `require`.
- No file imports any of the moved specs. `jest.config.mjs` (`roots: ['src','tests']`, any-depth
  `testRegex`, `moduleNameMapper` for `.js`), `tsconfig.json` (`tests/**/*.ts`),
  `tsconfig.build.json` (`src/**/*.ts` only) and `eslint.config.mjs` (`**/*.spec.ts`,
  `**/*.e2e-spec.ts`) already handle nested folders — no config change.

## Implementation Steps

### Step 1 — Move the specs and rewrite relative specifiers
Record the baseline first: run `docker-compose run --rm ward_tests yarn coverage` on the branch
before the move and note the number of test suites, tests and the coverage percentages.

Then `git mv` each file from `backend/tests/bank/` to `backend/tests/bank/transfer-links/`:

- `counterpart-transaction.resolver.spec.ts`
- `link-transfer-dtos.spec.ts`
- `transfer-link.writer.spec.ts`
- `transfer-link.writer.unlink.spec.ts`
- `transfer-links.controller.spec.ts`
- `transfer-links.e2e-spec.ts`
- `transfer-links.owner-matrix.e2e-spec.ts`
- `transfer-links.rejections.e2e-spec.ts`

In each moved file, rewrite only relative specifiers (keep the `.js` extension):

- `'../../src/…'` → `'../../../src/…'` (both `src/bank/…` and `src/core/…`, including `import type`)
- `'./support/…'` → `'../support/…'`
- `'./account.test-support.js'` → `'../account.test-support.js'`
- `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`

Per-file specifiers to rewrite:

- `counterpart-transaction.resolver.spec.ts`: `./account.test-support.js`,
  `./support/in-memory-where.js`, `../../src/bank/body-reference-errors.js`,
  `../../src/bank/counterpart-transaction.resolver.js`, `../../src/bank/entities/account.entity.js`,
  `../../src/core/owner/owner-context.js`, `../../src/core/validation/parse-id.js`
- `link-transfer-dtos.spec.ts`: `../../src/bank/dto/link-transfer.dto.js`,
  `../../src/core/validation/strict-validation.pipe.js`
- `transfer-link.writer.spec.ts`: `./support/build-transfer-link.js`, `./support/in-memory-where.js`,
  `../../src/bank/body-reference-errors.js`, `../../src/bank/entities/transaction.entity.js`,
  `../../src/core/http/error-codes.js`, `../../src/core/validation/parse-id.js`
- `transfer-link.writer.unlink.spec.ts`: `./support/build-transfer-link.js`,
  `../../src/core/http/error-codes.js`
- `transfer-links.controller.spec.ts`: `./account.test-support.js`,
  `./bank-controllers.test-support.js`, `../../src/bank/dto/link-transfer.dto.js`,
  `../../src/bank/transfer-links.controller.js`, `../../src/core/cache/cache-class.js`,
  `../../src/core/cache/cache-policy.decorator.js`, `../../src/core/owner/min-org-role.decorator.js`,
  `../../src/core/owner/org-role.js`
- `transfer-links.e2e-spec.ts` and `transfer-links.rejections.e2e-spec.ts`: imports
  `./support/bank-e2e.js`, `./support/build-bank-test-app.js`, `./support/in-memory-bank-repos.js`,
  `./support/owner-matrix.js`, `./support/transfer-links-e2e.js`, `./support/transfers-e2e.js`;
  plus the six `jest.mock` lines (9-14)
- `transfer-links.owner-matrix.e2e-spec.ts`: imports `./support/build-bank-test-app.js`,
  `./support/in-memory-bank-repos.js`, `./support/owner-matrix.js` (multi-line import, specifier
  on line 12), `./support/transfer-links-e2e.js`, `../../src/core/owner/org-role.js`; plus the
  six `jest.mock` lines (16-21)

The six `jest.mock` / `jest.requireActual` pairs in each e2e spec — both paths on each line change:

| `jest.mock('../../src/bank/…')` → `'../../../src/bank/…'` | `jest.requireActual('./support/…')` → `'../support/…'` |
|---|---|
| `ledger.query.js` | `in-memory-ledger.query.js` |
| `payment-generated.query.js` | `in-memory-payment-generated.query.js` |
| `account-balances.query.js` | `in-memory-ledger.query.js` |
| `reconciliation.query.js` | `in-memory-reconciliation.query.js` |
| `provider-bills-summary.query.js` | `in-memory-provider-bills-summary.query.js` |
| `transfer-counterpart.query.js` | `in-memory-transfer-counterpart.query.js` |

Review each changed mock line: a path that resolves to a different existing file would silently
swap the mock. Do not touch `describe`/`it`/`expect`, fixtures, comments, `support/`, root
test-support files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`.

### Step 2 — Verify
- `docker-compose run --rm ward_tests yarn coverage` — same suite/test counts and coverage
  percentages as the baseline from Step 1.
- `docker-compose run --rm ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build` — `dist/` contains no test files.
- `git diff -M --stat main...` shows only the 8 renames; every hunk touches only `import` /
  `jest.mock` / `jest.requireActual` lines.
- Quick check: `grep -rn "'\./\|'\.\./\.\./src" backend/tests/bank/transfer-links/` returns nothing.

## Files to Change
- `backend/tests/bank/counterpart-transaction.resolver.spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier rewrite
- `backend/tests/bank/link-transfer-dtos.spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier rewrite
- `backend/tests/bank/transfer-link.writer.spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier rewrite
- `backend/tests/bank/transfer-link.writer.unlink.spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier rewrite
- `backend/tests/bank/transfer-links.controller.spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier rewrite
- `backend/tests/bank/transfer-links.e2e-spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier and mock rewrite
- `backend/tests/bank/transfer-links.owner-matrix.e2e-spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier and mock rewrite
- `backend/tests/bank/transfer-links.rejections.e2e-spec.ts` → `backend/tests/bank/transfer-links/` — move + specifier and mock rewrite

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)

## Notes
- No new endpoint, auth or input handling: no `security` or `cache` review needed.
- `support/build-transfer-link.ts` (line 11), `support/transfer-links-e2e.ts` (line 8) and
  `support/transfers-e2e.ts` (line 7) mention the moved specs by basename in comments only; the
  basenames stay valid, and the issue forbids touching `support/`, so leave them.
- Faster local loop while editing: `docker-compose run --rm ward_tests yarn test tests/bank/transfer-links`.
