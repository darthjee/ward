# One occurrence per schedule

A lazy `ScheduleSweepWriter` handles one schedule id for a given `today` and returns its outcome
(`generated`, `suppressed`, `failed`, nothing due or not marked), whether it marked the schedule,
and the owner when an occurrence row was committed.

Main transaction, in the spec's order:

- Lock the schedule by id (`lockSchedule` is not reused: it needs an owner up front and throws).
- Read only the occurrence rows of the periods the late window can touch (`periodKey` in the keys
  of `today - 5` to `today`), call `dueOccurrence`, and lock the period's row only if one exists
  (avoids gap locks).
- Read the source account for the `OwnerScope`, then `lockTransferAccounts` and `blockedReason`.
- `writePair` with the effective date, the schedule's amount, `description` and `notes`.
- Insert or update the row, then set `lastSweptOn`. An update of a `failed` row takes the current
  dates and keeps `attemptCount`.

Errors, after rollback:

- Deadlock or lock timeout (either transaction): nothing recorded, unmarked.
- Duplicate key: not counted; mark the schedule in a short transaction under its lock.
- Anything else: a second transaction locks the schedule (gone: record nothing) and, unless the
  period holds a non-`failed` row, upserts `failed` / `write_failed`, sets `failedOn` and marks.
  If that fails too, leave it unmarked.

Log only the schedule id and a fixed code, never the error message.

Relies on: [generating](../../../specs/recurring-transfers/execution.md#generating-one-occurrence),
[retries](../../../specs/recurring-transfers/execution.md#retries),
[eligibility](../../../specs/recurring-transfers/recurrence.md#eligibility),
[account changes](../../../specs/recurring-transfers/lifecycle.md#account-changes).

## Files to Change

- `backend/src/bank/transfer-schedules/schedule-sweep.writer.ts` (new)
- `backend/src/bank/transfer-schedules/schedule-sweep-failure.ts` (new: failure and mark-only transactions)
- `backend/src/bank/bank.module.ts`
- `backend/tests/bank/transfer-schedules/schedule-sweep.writer.spec.ts` (new: outcomes, error
  classes including deadlock, failed-row updates, log content)
