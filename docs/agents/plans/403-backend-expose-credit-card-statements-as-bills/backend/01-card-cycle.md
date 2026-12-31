# Card cycle generator

Pure functions, no I/O, in a new `card-cycle.ts`, reusing `clampDay`, `addDays` and `shiftWeekend` from `occurrence-generator.ts`.

- A `CardStatement` is `{ closing, nominal, effective }`.
- For each month: `closing = clampDay(y, m, closingDay)`; `due = clampDay(y, m, dueDay)`; if `due <= closing`, clamp `dueDay` in the next month.
- `cardStatementsBetween(schedule, closingDay, from, to, today)` returns statements whose effective date is in range. Start scanning two months before `from`. Require `closing >= billsFrom` and `closing < today` (D1), and keep one per due date (D2).
- `cardStatementOn(schedule, closingDay, date)` returns the statement whose nominal due date is `date`, or `null`. It has no "closed" condition, so history and pay can apply their own.
- No statements when `closingDay`, `dueDay` or `billsFrom` is `null`, when `showInCalendar` is false, or when archived.

Specs cover days 29-31, leap and non-leap February, year boundaries, due before and after closing, equal days, the D2 collision, weekend shift and the `bills_from` guard.

## Files to Change
- `backend/src/bank/card-cycle.ts` (new)
- `backend/tests/bank/card-cycle.spec.ts` (new)
