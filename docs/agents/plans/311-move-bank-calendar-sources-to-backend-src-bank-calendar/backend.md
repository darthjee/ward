# Backend Plan: Move bank calendar sources to backend/src/bank/calendar

Main plan: [plan.md](plan.md)

## Overview
Move five calendar source files into `backend/src/bank/calendar/` (the DTO into its `dto/`), move `calendar.occurrences.spec.ts` to the root of `backend/tests/bank/`, and rewrite the relative imports that break.

## Context
Part of Epic #297. The `accountant/` move (#310, commit `b1befa5`) is the pattern to copy. No behaviour, API, route, schema or migration change. Imports stay relative with the `.js` suffix; no path aliases and no re-export shims at the old paths.

Paths below are relative to `backend/`.

## Implementation Steps

### Step 1 — Record the baseline and move the sources

Before touching any file, record the suite and test counts of unit/e2e and integration, and the four coverage percentages (commands in [CI Checks](#ci-checks)). The PR needs them.

Then `git mv` the five files:

| From | To |
|---|---|
| `src/bank/calendar.controller.ts` | `src/bank/calendar/calendar.controller.ts` |
| `src/bank/calendar.service.ts` | `src/bank/calendar/calendar.service.ts` |
| `src/bank/calendar.query.ts` | `src/bank/calendar/calendar.query.ts` |
| `src/bank/calendar-totals.ts` | `src/bank/calendar/calendar-totals.ts` |
| `src/bank/dto/calendar-query.dto.ts` | `src/bank/calendar/dto/calendar-query.dto.ts` |

Rewrite imports in the moved files:

- **Unchanged:** imports between the moved files (`./calendar.service.js`, `./calendar.query.js`, `./calendar-totals.js`, `./dto/calendar-query.dto.js`).
- **In the four files in `calendar/`:** every other `./x` becomes `../x` (including `./entities/`, `./account-types/` and the multi-line `./occurrence-response.js` import in the service), and `../core/` becomes `../../core/`.
- **In the DTO:** `./field-validators.js` becomes `../../dto/field-validators.js`, and `../../core/` becomes `../../../core/`.

Rewrite the importers, `./calendar.<x>.js` to `./calendar/calendar.<x>.js`:

- `bank.module.ts`: the `CalendarQuery` and `CalendarService` imports, and the `CalendarService` re-export.
- `bank-routes.module.ts`: the `CalendarController` import.
- `bank-module.loader.ts`: the `CalendarService` import, which stays `import type`.

Keep the lazy-loading boundary: in `calendar.controller.ts`, the import from `./calendar.service.js` stays `import type`. `BankModuleLoader` and `CalendarQueryDto` stay value imports, as they are today (dependency injection and the validation pipe need them).

### Step 2 — Move the spec, update test imports and verify

`git mv tests/bank/calendar/calendar.occurrences.spec.ts tests/bank/calendar.occurrences.spec.ts`. In it, `../../../src/` becomes `../../src/`, `../account.test-support.js` becomes `./account.test-support.js`, and `../support/` becomes `./support/`. Do not merge it with `tests/bank/occurrences.spec.ts`.

Point the remaining specs at `src/bank/calendar/`: the five files listed under [Files to Change](#files-to-change). No `jest.mock` path names a calendar source, so none changes.

Then verify:

1. Run lint. `import/order` is alphabetical and will probably want some imports reordered at the new depths; `yarn lint_fix` does it. Check that the resulting diff touches only import lines of files in this plan.
2. Run typecheck, build, coverage and integration. Counts must equal the baseline and coverage must not drop. Confirm `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
3. Search for leftovers, from `backend/`. This must print nothing:

   ```bash
   grep -rnE "bank/calendar[.-](controller|service|query|totals)|bank/dto/calendar-query|'\./calendar[.-]" src tests | grep -v '^src/bank/calendar/'
   ```

4. Search `docs/` and `.claude/agents/` for the old source paths. No hit is expected; if one appears, report it to `architect`, who owns those files.
5. With everything committed, run `git diff -M --stat origin/main...HEAD -- backend` and `git diff -M --summary origin/main...HEAD -- backend`. All six moves must show as renames: the controller at about 85% similarity, the other sources at about 90% or more.

## Files to Change

Moved, with import lines rewritten:

- `src/bank/calendar.controller.ts`, `calendar.service.ts`, `calendar.query.ts`, `calendar-totals.ts` — to `src/bank/calendar/`
- `src/bank/dto/calendar-query.dto.ts` — to `src/bank/calendar/dto/`
- `tests/bank/calendar/calendar.occurrences.spec.ts` — to `tests/bank/`

Import paths only:

- `src/bank/bank.module.ts` — two imports and one re-export
- `src/bank/bank-routes.module.ts` — one import
- `src/bank/bank-module.loader.ts` — one type import
- `tests/bank/bank-module.loader.spec.ts` — `CalendarService`
- `tests/bank/calendar/calendar.query.spec.ts` — `CalendarQuery`
- `tests/bank/calendar/calendar.service.spec.ts` — `CalendarService`
- `tests/bank/calendar/calendar.totals.spec.ts` — `calendar-totals`
- `tests/database/integration/bills-calendar.integration-spec.ts` — `CalendarQuery` and `CalendarService`

## CI Checks

Run from the repository root, never with `yarn` on the host:

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes

- In #319, `yarn coverage` timed out locally with default workers under host load, before and after the move. If that happens, use `yarn coverage --maxWorkers=4` for both the baseline and the final run.
- #319 ended at 265 suites / 4793 tests (unit/e2e) and 31 / 207 (integration). Use these as a sanity check only; record a fresh baseline.
- `bill-schedule`, `account-refs`, `account-types/`, `entities/`, `dto/field-validators.ts`, `occurrence-*` and everything in `tests/bank/support/` stay where they are.
- If a file clearly belongs elsewhere, it may go there, provided the PR records the change.
- Security and cache reviews are not needed: no endpoint, header, auth or input handling changes.
- No doc change is expected. The notes about the flat `src/bank/` in `docs/agents/modules/bank.md` and `docs/agents/contributing.md` are left for the last sub-issue of #297.
