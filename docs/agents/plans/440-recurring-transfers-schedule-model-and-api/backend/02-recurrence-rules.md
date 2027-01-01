# Recurrence rules

Pure functions over the schedule fields and its occurrence rows: nominal and effective dates,
floor, late window, `ends_on`, `period_key`, `next_occurrence` and the skip date rules.

Relies on:

- [Dates](../../../specs/recurring-transfers/recurrence.md#dates)
- [Eligibility](../../../specs/recurring-transfers/recurrence.md#eligibility)
- [Missed sweeps](../../../specs/recurring-transfers/recurrence.md#missed-sweeps)
- [One pair per period](../../../specs/recurring-transfers/recurrence.md#one-pair-per-period)
- [Next occurrence](../../../specs/recurring-transfers/recurrence.md#next-occurrence)
- [Skip](../../../specs/recurring-transfers/lifecycle.md#skip)
- [Retries](../../../specs/recurring-transfers/execution.md#retries)
- [Recurrence tests](../../../specs/recurring-transfers/testing.md#recurrence)

## Files to Change

- `backend/src/bank/transfer-schedules/schedule-recurrence.ts` (new): adapts a schedule to
  `BillSchedule` (`billsFrom = max(starts_on, eligible_from)`, `showInCalendar: true`,
  `archived: false`) and reuses `clampDay`, `shiftWeekend`, `occurrencesBetween` and
  `isNominalOccurrence`. Includes the due occurrence function the sweep will call.
- `backend/src/bank/occurrence-generator.ts`: unchanged; existing bill specs must pass as they are.
- `backend/tests/bank/transfer-schedules/schedule-recurrence.spec.ts` (new).
