# Backend Plan: Split oversized bank calendar specs

Main plan: [plan.md](plan.md)

## Overview
Split the two bank calendar specs along their natural seams:

- e2e: `calendar.json` cases, `calendar/overdue.json` cases (with the "provider with two
  recurring bills" case), and the `owner contexts` cases.
- unit: the pure helpers (`billSourceOf`, `buildOccurrence`, `compareOccurrences`, `source_bill`),
  `calendar totals`, `CalendarQuery`, and `CalendarService`.

Shared setup goes into two new domain-named support files:
`tests/support/calendar-e2e.ts` and `tests/support/calendar.fixtures.ts`. This is a test-only
refactor. No production class is split, and no behavior, route or response changes.

## Context
Part of epic #232. `backend/eslint.config.mjs` currently turns `max-lines` off for
`**/*.spec.ts` / `**/*.e2e-spec.ts`. A later sub-issue re-enables it at 300 lines, so every spec
and every new support file must be at most 300 lines. Support files are not specs, so the
existing `max-lines: 300` and jsdoc rules already apply to them.

Baseline case counts, to be confirmed by a jest run before changing anything:

- `calendar.e2e-spec.ts`: **45** cases.
  - `describe.each(CONTEXTS)` has 2 contexts (Personal and organization). Each context runs 20
    cases: `calendar.json` has 16 (9 `it` plus a 7-row `it.each`), "provider with two recurring
    bills" has 1, and `calendar/overdue.json` has 3. That makes 40.
  - `owner contexts` has 5 (3 `it` plus a 2-row `it.each`).
- `calendar-units.spec.ts`: **19** cases. `billSourceOf` 2, `buildOccurrence` 4,
  `compareOccurrences` 2, `calendar totals` 2, `CalendarQuery` 4, `source_bill` 1,
  `CalendarService` 4.

The pattern to mirror is `tests/support/provider-bills-e2e.ts` and `tests/support/transfers-e2e.ts`:

- The helper factory takes a lazy `() => ({ app, repos })` getter.
- Every spec keeps its own `let app` / `let repos`, `jest.mock` lines and
  `beforeAll` / `afterAll`.
- Every export has JSDoc, and the header comment names the specs that use the file.

## Steps

- [01 — Extract calendar e2e support](backend/01-extract-calendar-e2e-support.md)
- [02 — Split calendar e2e spec](backend/02-split-calendar-e2e-spec.md)
- [03 — Extract calendar unit fixtures](backend/03-extract-calendar-unit-fixtures.md)
- [04 — Split calendar unit spec](backend/04-split-calendar-unit-spec.md)

## CI Checks
Run every command through docker-compose. The service is `ward_tests`.

- Case count, before and after (expect 45 + 19 = 64):
  `docker-compose run --rm ward_tests yarn test bank/tests/calendar --verbose`
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- `jest.mock` calls are hoisted per file. Each new e2e spec must repeat the three mocks
  (`ledger.query`, `account-balances.query`, `provider-bills-summary.query`) that sit at the top of
  the current e2e spec.
- `backend/jest.config.mjs` uses `testRegex: '.*\\.(spec|e2e-spec)\\.ts$'`, so all new spec names
  are picked up. The support files must not end in `.spec.ts`.
- Edit existing shared support files (`bank-e2e.ts`, `build-bank-test-app.ts`,
  `in-memory-bank-repos.ts`, `owner-matrix.ts`) only additively, if at all. The plan does not
  require any change to them. This avoids conflicts with the other #232 sub-issues.
- Keep the outer `describe` titles recognizable, e.g. `calendar (e2e)` and the original inner
  block names, so test titles do not drift.
- The PR description should report the before and after case counts (64 → 64) and confirm that
  coverage did not decrease.
