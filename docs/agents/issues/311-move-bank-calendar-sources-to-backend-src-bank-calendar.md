# Issue: Move bank calendar sources to backend/src/bank/calendar

## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **calendar** concern into `backend/src/bank/calendar/`, and its DTO into `backend/src/bank/calendar/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

It follows the `accountant/` move (#310, merged in #319), which is the pattern to copy. The moves of #297 run one after another, because each one edits shared Bank files.

**Owner:** `backend` agent.

## Problem

The calendar sources sit flat in `backend/src/bank/`, while their specs are already grouped in `backend/tests/bank/calendar/`, so the tests do not mirror the source. One spec in that folder, `calendar.occurrences.spec.ts`, does not test any calendar source.

## Expected Behavior

- No `.ts` file of the calendar concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- Every spec in `tests/bank/calendar/` covers the calendar concern.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- Git detects every move as a rename, and only import lines (paths and their order) change in the moved source files. `calendar.controller.ts` is short and lands at about 85% similarity; the other source files stay at about 90% or more.

## Solution

### Files to move (with `git mv`)

| From | To |
|---|---|
| `src/bank/calendar.controller.ts` | `src/bank/calendar/calendar.controller.ts` |
| `src/bank/calendar.service.ts` | `src/bank/calendar/calendar.service.ts` |
| `src/bank/calendar.query.ts` | `src/bank/calendar/calendar.query.ts` |
| `src/bank/calendar-totals.ts` | `src/bank/calendar/calendar-totals.ts` |
| `src/bank/dto/calendar-query.dto.ts` | `src/bank/calendar/dto/calendar-query.dto.ts` |
| `tests/bank/calendar/calendar.occurrences.spec.ts` | `tests/bank/calendar.occurrences.spec.ts` |

The spec moves to the test root, keeping its name, because it is cross-concern: it tests `bill-schedule` (which will move to `bills/`) and `occurrence-response` (which stays at the root). The root `occurrences.spec.ts` is a different spec (it tests `occurrence-generator`); do not merge them.

### Imports to rewrite

- Inside the moved files.
- `src/bank/bank.module.ts` (two imports and the `CalendarService` re-export), `src/bank/bank-routes.module.ts` and `src/bank/bank-module.loader.ts`.
- `tests/bank/bank-module.loader.spec.ts`.
- `tests/bank/calendar/calendar.query.spec.ts`, `calendar.service.spec.ts` and `calendar.totals.spec.ts`.
- `tests/database/integration/bills-calendar.integration-spec.ts`.

### Rules

- Module-level and cross-concern files at the Bank root, the shared `entities/` folder and `dto/field-validators.ts` stay where they are. So do `bill-schedule`, `account-refs` and `account-types/`, which belong to other concerns.
- Lazy-loading boundary: `calendar.controller.ts`, `bank-routes.module.ts` and `bank-module.loader.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- `tests/bank/support/` is not split by concern: `calendar.fixtures.ts` and `calendar-e2e.ts` stay there.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

### Docs

No doc currently names a moved file path, so no doc change is expected; search again before opening the PR. The `docs/agents/modules/bank.md#tests` and `contributing.md` notes about the flat `src/bank/` are left for the last sub-issue of #297 (`accounts/`).

## Benefits

- The calendar specs mirror their source, as in the rest of the project.
- The flat `src/bank/` folder shrinks, one small reviewable PR at a time.
