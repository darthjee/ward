# Issue: Split oversized bank calendar specs

## Description
Part of epic #232 (reduce oversized backend test files). Responsible agent: **backend**.

Two bank calendar spec files are over the 300-line limit:

- `backend/src/bank/tests/calendar.e2e-spec.ts` (362 lines)
- `backend/src/bank/tests/calendar-units.spec.ts` (337 lines)

## Problem
`backend/eslint.config.mjs` currently turns `max-lines` off for spec files. A later sub-issue of #232 re-enables it as a warning at 300 lines, so these files must be under the limit first.

## Expected Behavior
- Every file listed above, and every file it is split into, is **≤ 300 lines**.
- What is tested does not change: the same number of test cases before and after (compare the counts reported by the relevant jest run). Any difference caused by a production class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full test suites pass.

## Solution
Pick per file whatever fits best:

- Break a spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`, e.g. `bills.crud.e2e-spec.ts`).
- Extract static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Extract factories as plain TypeScript builder functions (e.g. `buildAccount(overrides)`), with no new dependency.
- Extract repeated test patterns (owner/role matrices, lock checks, 401/403/404 cases, CRUD shapes) into helper functions that register `describe`/`it` blocks.
- Only when a spec is large because the class under test does too much: split the production class, with no behavior, route or response change.

Natural seams in the current files (suggestions, not requirements):

- `calendar.e2e-spec.ts`: `calendar.json` cases, `calendar/overdue.json` cases (plus the "provider with two recurring bills" case), and the `owner contexts` cases. The shared setup could move to a new `tests/support/calendar-e2e.ts`.
- `calendar-units.spec.ts`: the pure helpers (`billSourceOf`, `buildOccurrence`, `compareOccurrences`, calendar totals, `source_bill`) apart from `CalendarQuery` and `CalendarService`.

### Conventions
- New helpers go in **new, domain-named files** in the module's own `tests/support/` folder, to avoid conflicts with the other #232 sub-issues running in parallel. Existing shared support files (`bank-e2e.ts`, `build-bank-test-app.ts`, `in-memory-bank-repos.ts`, `owner-matrix.ts`, …) may be reused, and only edited additively.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

## Benefits
- Unblocks re-enabling `max-lines` for spec files (epic #232).
- Smaller, behavior-focused calendar specs that are easier to read and change.
