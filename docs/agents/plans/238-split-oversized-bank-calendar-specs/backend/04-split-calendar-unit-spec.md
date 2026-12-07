# Split calendar unit spec

Replace `backend/src/bank/tests/calendar-units.spec.ts` with four specs that import from
`support/calendar.fixtures.ts`:

| File | Contents | Cases |
|---|---|---|
| `calendar.occurrences.spec.ts` | `billSourceOf`, `buildOccurrence` (with its `refs` map), `compareOccurrences` (with its `entry` builder), `source_bill` | 2 + 4 + 2 + 1 = 9 |
| `calendar.totals.spec.ts` | `calendar totals`, with the local `view()` helper | 2 |
| `calendar.query.spec.ts` | `CalendarQuery`, with its local `setup()` | 4 |
| `calendar.service.spec.ts` | `CalendarService`, with its local `provSource` | 4 |

The total is 19, unchanged. Delete the original `calendar-units.spec.ts`. Move the test bodies
verbatim. All of them are well under 300 lines (estimates: about 130, 35, 80 and 80).

`source_bill` sits between `CalendarQuery` and `CalendarService` in the current file, but it tests
a pure helper (`billSourceOfProviderBill` / `billInput`), so it belongs in the occurrences spec.

## Files to Change
- `backend/src/bank/tests/calendar-units.spec.ts`: deleted; its contents are split below.
- `backend/src/bank/tests/calendar.occurrences.spec.ts`: new, with the pure occurrence helper cases.
- `backend/src/bank/tests/calendar.totals.spec.ts`: new, with the calendar totals cases.
- `backend/src/bank/tests/calendar.query.spec.ts`: new, with the `CalendarQuery` cases.
- `backend/src/bank/tests/calendar.service.spec.ts`: new, with the `CalendarService` cases.
