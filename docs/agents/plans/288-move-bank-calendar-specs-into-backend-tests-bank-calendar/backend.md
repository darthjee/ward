# Backend Plan: Move Bank calendar specs into backend/tests/bank/calendar/

Main plan: [plan.md](plan.md)

## Overview
Move the 7 calendar specs from `backend/tests/bank/` into a new `backend/tests/bank/calendar/`
subfolder with `git mv`, then add exactly one `../` to every relative specifier in them. Same
shape as the already merged sibling moves (#279 accounts, #280 account-types, #281 bills,
#282 provider-bills, #283 transactions), which touched only the moved spec files.

## Context
- All 7 listed files exist at the root of `backend/tests/bank/` today; `calendar/` does not exist.
- No unlisted calendar spec remains at the root. `occurrences.spec.ts` (tests
  `occurrence-generator`), `bank-module.loader.spec.ts` (tests the module loader) and
  `ledger-date.spec.ts` (tests `ledger-date`) stay at the root by the #277 placement rule.
- `backend/jest.config.mjs` discovers specs via `roots: ['src','tests']` + `testRegex`, so the
  new subfolder is picked up automatically; coverage only collects `src/**`; `tsconfig.json`
  includes `tests/**/*.ts`; `tsconfig.build.json` excludes specs; ESLint has no `tests/`
  path-specific rules. None of these change.
- The 7 files use no `__dirname`, `path.*`, `readFileSync`, `require()`, dynamic `import()` or
  snapshots, so nothing breaks beyond the relative specifiers.

## Implementation Steps

### Step 1 — git mv the specs and rewrite relative specifiers
Run `git mv` for each file (so review shows renames):

- `backend/tests/bank/calendar.occurrences.spec.ts` → `backend/tests/bank/calendar/calendar.occurrences.spec.ts`
- `backend/tests/bank/calendar.overdue.e2e-spec.ts` → `backend/tests/bank/calendar/calendar.overdue.e2e-spec.ts`
- `backend/tests/bank/calendar.owner-contexts.e2e-spec.ts` → `backend/tests/bank/calendar/calendar.owner-contexts.e2e-spec.ts`
- `backend/tests/bank/calendar.query.spec.ts` → `backend/tests/bank/calendar/calendar.query.spec.ts`
- `backend/tests/bank/calendar.range.e2e-spec.ts` → `backend/tests/bank/calendar/calendar.range.e2e-spec.ts`
- `backend/tests/bank/calendar.service.spec.ts` → `backend/tests/bank/calendar/calendar.service.spec.ts`
- `backend/tests/bank/calendar.totals.spec.ts` → `backend/tests/bank/calendar/calendar.totals.spec.ts`

Then, in each moved file, apply exactly these prefix rewrites (keep the `.js` extension; bare
package imports are unchanged):

- `'./account.test-support.js'` → `'../account.test-support.js'`
- `'./support/<x>.js'` → `'../support/<x>.js'`
- `'../../src/bank/<x>.js'` → `'../../../src/bank/<x>.js'`

Specifiers per file (line numbers as of `main`):

- `calendar.occurrences.spec.ts`: L1 account.test-support, L2 support/calendar.fixtures,
  L3 src/bank/bill-schedule, L4 src/bank/occurrence-response.
- `calendar.overdue.e2e-spec.ts`: L2 support/bank-e2e, L3 support/build-bank-test-app,
  L4 support/calendar-e2e, L5 support/in-memory-bank-repos, L6 src/bank/ledger-date,
  L7 src/bank/occurrence-generator, L8 src/bank/occurrence-response; L10–12 each have a
  `jest.mock` path (`src/bank/ledger.query`, `src/bank/account-balances.query`,
  `src/bank/provider-bills-summary.query`) and a `jest.requireActual` path
  (`support/in-memory-ledger.query` on L10–11, `support/in-memory-provider-bills-summary.query`
  on L12) — both specifiers on each line change.
- `calendar.owner-contexts.e2e-spec.ts`: L2 support/bank-e2e; L13 support/build-bank-test-app
  (closing line of the multi-line import starting at L3 — only L13 changes);
  L14 support/calendar-e2e; L15 support/in-memory-bank-repos; L17–19 the same three
  `jest.mock` + `jest.requireActual` pairs as `overdue`.
- `calendar.query.spec.ts`: L1 account.test-support, L2 support/calendar.fixtures,
  L3 src/bank/calendar.query.
- `calendar.range.e2e-spec.ts`: L2 support/bank-e2e, L3 support/build-bank-test-app,
  L4 support/calendar-e2e, L5 support/in-memory-bank-repos, L6 support/owner-matrix;
  L8–10 the same three `jest.mock` + `jest.requireActual` pairs.
- `calendar.service.spec.ts`: L1 account.test-support, L2 support/calendar.fixtures,
  L3 src/bank/bill-schedule, L4 src/bank/calendar.service.
- `calendar.totals.spec.ts`: L1 src/bank/calendar-totals, L2 src/bank/occurrence-response.

No `describe` / `it` / `expect` / fixture / comment changes; no rename, split, merge or delete.
Review every changed `jest.mock` line: a path resolving to a *different* existing file would
silently swap the mock.

### Step 2 — Verify
- Record the test-suite and test counts from `main` before the change, then compare:
  `docker-compose run ward_tests yarn coverage` must report the same suite/test counts and
  unchanged coverage percentages.
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck` (covers `tests/`)
- `docker-compose run --rm --no-deps ward_tests yarn build` — `dist/` must contain no test files.
- `git diff -M --stat` shows only the 7 renames; hunks touch only `import` / `jest.mock` /
  `jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/calendar.occurrences.spec.ts` → `backend/tests/bank/calendar/calendar.occurrences.spec.ts` — move + specifier rewrite
- `backend/tests/bank/calendar.overdue.e2e-spec.ts` → `backend/tests/bank/calendar/calendar.overdue.e2e-spec.ts` — move + specifier rewrite (incl. mocks)
- `backend/tests/bank/calendar.owner-contexts.e2e-spec.ts` → `backend/tests/bank/calendar/calendar.owner-contexts.e2e-spec.ts` — move + specifier rewrite (incl. mocks)
- `backend/tests/bank/calendar.query.spec.ts` → `backend/tests/bank/calendar/calendar.query.spec.ts` — move + specifier rewrite
- `backend/tests/bank/calendar.range.e2e-spec.ts` → `backend/tests/bank/calendar/calendar.range.e2e-spec.ts` — move + specifier rewrite (incl. mocks)
- `backend/tests/bank/calendar.service.spec.ts` → `backend/tests/bank/calendar/calendar.service.spec.ts` — move + specifier rewrite
- `backend/tests/bank/calendar.totals.spec.ts` → `backend/tests/bank/calendar/calendar.totals.spec.ts` — move + specifier rewrite

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `npm run test:integration` (CI job: `backend_integration`) — unaffected by the move, but runs on the PR.

## Notes
- Do not touch `support/`, root test-support files, `jest.config.mjs`, `tsconfig*.json` or
  `eslint.config.mjs`. If any seems to need a change, the mapping is wrong — stop and revisit.
- `support/calendar.fixtures.ts` (L6) and `support/calendar-e2e.ts` (L8) mention these specs by
  bare name in comments (e.g. `calendar.range`), not by path; they stay correct and are not edited.
- No new endpoint, auth, proxy or cache change: no `security` or `cache` review needed.
