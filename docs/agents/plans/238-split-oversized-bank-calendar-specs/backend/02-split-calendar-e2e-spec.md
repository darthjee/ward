# Split calendar e2e spec

Replace `backend/src/bank/tests/calendar.e2e-spec.ts` with three specs. Each spec:

- keeps the three `jest.mock` lines,
- declares `let app` / `let repos`,
- calls `calendarE2e(() => ({ app, repos }))`,
- runs `beforeAll(buildBankTestApp, 30_000)`, `beforeEach(() => clearRepos(repos))` and
  `afterAll(close)`.

The specs:

| File | Contents (lines in the current file) | Cases |
|---|---|---|
| `calendar.range.e2e-spec.ts` | `describe.each(CONTEXTS)` → `calendar.json` (L94–251) | 16 × 2 = 32 |
| `calendar.overdue.e2e-spec.ts` | `describe.each(CONTEXTS)` → "provider with two recurring bills" (L253–268) and `calendar/overdue.json` (L270–316). Imports `todayUtc`, `addDays`, `OccurrenceResponse` | 4 × 2 = 8 |
| `calendar.owner-contexts.e2e-spec.ts` | `owner contexts` (L319–361). Imports `ADMIN`, `BOB`, `BOB_ORG`, `ALICE_ORG`, `NOT_FOUND_BODY`, `send`, `base`, `JANUARY` | 5 |

The total is 45, unchanged. Delete the original `calendar.e2e-spec.ts`. Move the test bodies
verbatim and do not change any assertion. Each spec should be at most 300 lines (estimates: about
200, 110 and 80).

## Files to Change
- `backend/src/bank/tests/calendar.e2e-spec.ts`: deleted; its contents are split below.
- `backend/src/bank/tests/calendar.range.e2e-spec.ts`: new, with the `calendar.json` cases.
- `backend/src/bank/tests/calendar.overdue.e2e-spec.ts`: new, with the overdue and two-recurring-bills cases.
- `backend/src/bank/tests/calendar.owner-contexts.e2e-spec.ts`: new, with the owner-context cases.
