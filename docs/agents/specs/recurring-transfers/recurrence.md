# Recurrence and due selection

All dates are `YYYY-MM-DD` calendar dates and "today" is the UTC date.

## Dates

The rules are those of the
[Calendar recurrence](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/calendar.md#recurrence):

- **Monthly** repeats on `due_day`, clamped to the month's last day.
- **Yearly** repeats on `due_month` / `due_day`; 29 February becomes 28 February in non-leap
  years.
- **Nominal date**: after the clamp, before the weekend shift. It is the occurrence identity.
- **Effective date**: a Saturday or Sunday moves to the following Monday. No holidays.
- The pair's transaction `date` is the **effective** date on both sides.

Reuse the pure helpers of `backend/src/bank/occurrence-generator.ts` (`clampDay`, `shiftWeekend`,
`occurrencesBetween`, `isNominalOccurrence`) by passing a schedule with `billsFrom` set to the
floor below, `showInCalendar: true` and `archived: false`. Their behaviour for bills must not
change.

## Eligibility

Let `floor = max(starts_on, eligible_from)`. An occurrence is **due** when all hold:

1. The schedule is `active`.
2. `effective <= today`. A pair is never dated in the future.
3. `effective >= today - 3` (the **late window**).
4. `nominal >= floor`.
5. `ends_on` is `NULL`, or `nominal <= ends_on`.
6. No occurrence row holds its period, except a `failed` row that may be retried
   (see [Retries](execution.md#retries)).

`eligible_from` is set by the server to today when the schedule is created, when it is resumed,
and when `due_day`, `due_month` or `starts_on` actually changes. So:

- nothing with a nominal date before creation is ever generated, even inside the late window;
- resuming backfills nothing;
- a recurrence edit never writes a pair for a nominal date before the edit;
- the first occurrence is the first nominal date on or after `starts_on` (and the floor).

Editing accounts, amount, texts or `ends_on` does not move the floor.

## Missed sweeps

- A sweep up to 3 days after the effective date still generates the pair, dated on the effective
  date. This covers a failed daily run and a weekend outage.
- Anything older is never generated and leaves no row. There is no catch-up and no manual
  "generate" action; the user records a manual transfer.
- At most one occurrence of a schedule can be due in one window.
- Accounts and fields are judged as they are **when the sweep runs**.

## One pair per period

- `period_key` is the nominal month (`monthly`) or year (`yearly`).
- Unique `(schedule_id, period_key)` lets only one row, and so at most one pair, exist per period,
  whatever `due_day` or `due_month` become. `frequency` cannot change.
- A period holding a `generated`, `skipped` or `suppressed` row is closed, also after the pair is
  deleted or unlinked.

## Next occurrence

Responses derive `next_occurrence`: the earliest occurrence of an `active` schedule that meets
conditions 3 to 6 above (it may be today or up to 3 days old, meaning not yet swept). It is `null`
for `paused` and `stopped` schedules and past `ends_on`. It is never stored. Compute it by
looking forward period by period and stop after the first free period (bounded, at most a few
steps plus the schedule's future skips).

## Reference

- [Calendar recurrence](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/calendar.md)
- [Occurrence generator](https://github.com/darthjee/ward/blob/main/backend/src/bank/occurrence-generator.ts)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

See [Recurrence](testing.md#recurrence).
