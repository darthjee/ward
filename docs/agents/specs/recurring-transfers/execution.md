# Execution

## Sweep route

`POST /bank/transfer-schedules/sweep.json`, following the
[bill-reminder sweep](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md#bill-reminders):

- A resident controller that is not owner-scoped (no organization form), `@Public()`, ignoring
  the body, loading the lazy `BankModule` only after the guard passes.
- Guard: header `X-Ward-Sweep-Secret` compared in constant time with
  `WARD_TRANSFER_SWEEP_SECRET`. Missing, wrong or unset is the uniform `404`.
- `200 { "processed": 3, "generated": 2, "suppressed": 1, "failed": 0, "has_more": false }`.
  `processed` counts schedules marked swept. Counts only.
- Cache class `never`, with the [invalidation](security-operations.md#caching) of the owners
  written.

## Batching

One call:

1. Takes up to **100** `active` schedules with `last_swept_on` null or before today, ordered by
   `(last_swept_on, id)`, nulls first. Never loads all schedules.
2. Handles them one at a time, sequentially; each has at most one due occurrence.
3. Stops starting schedules after **60 seconds**.
4. Sets `last_swept_on = today` on each schedule handled, whether it generated, suppressed,
   failed or had nothing due. The mark is written under the schedule lock, so a concurrent edit
   that cleared it is not overwritten.
5. Returns `has_more: true` while unswept `active` schedules remain.

## Generating one occurrence

One database transaction per schedule:

1. Lock the schedule row `FOR UPDATE`. Gone, not `active` or already swept today: nothing to do.
2. Compute the due occurrence from the locked fields
   ([Eligibility](recurrence.md#eligibility)). None: mark and commit.
3. Lock the occurrence row of that `period_key`, if any. Final row: mark and commit.
4. Take the owner from the source account and share-lock both accounts in ascending id order.
   Apply [Account changes](lifecycle.md#account-changes); a blocked pair records `suppressed`.
5. Write the transfer row and both transactions through the shared transfer writer.
6. Insert (or update a `failed`) occurrence row as `generated` with the `transfer_id`.
7. Mark the schedule and commit.

- **Crash safety:** pair and occurrence commit together or not at all. There is no state "pair
  written, occurrence not recorded", so no reconciliation step, `generating` state or lease
  exists. A crash rolls back and the database releases the locks.
- **Concurrency:** a second sweep, or an edit, pause, skip or delete, waits on the schedule lock
  and then sees the committed state. The two unique keys are the backstop: a duplicate rolls back
  the whole transaction, pair included, and counts as already done.
- Schedule writes (PATCH, lifecycle, skip) also lock the schedule row first, then accounts.
- A deadlock or lock timeout (including one with an account delete) records no attempt and leaves
  the schedule unmarked, so a following call retries it. An archive that commits first is seen in
  step 4; one that waits applies after the pair.

## Transfer writer

Do not write a second pair implementation. Split `TransferWriter`
(`backend/src/bank/transfers/transfer.writer.ts`) so that account locking and the row writes
accept the caller's `EntityManager` and an owner scope (`OwnerScope`, no role); `create` keeps its
present behaviour and errors by calling them inside its own transaction.

- The sweep passes the amount, the effective date, the schedule's `description` (absent gives the
  usual "Transfer to / from <name>" labels with current account names) and `notes`.
- Rules added to the writer later, such as investment classification, then apply to scheduled
  pairs too.
- `lockTransferAccounts` is reused with the same ascending id order.

## Retries

- An unexpected error rolls the transaction back. A second short transaction locks the schedule
  and, unless the period now holds a non-`failed` row, upserts the row as `failed`
  (`write_failed`), increments `attempt_count`, sets `failed_on` and marks the schedule.
- A `failed` row is retried only on a later UTC day, while still due, with fewer than **3**
  attempts.
- A success changes the row to `generated` and clears `reason`.
- Every update of a `failed` row (success, new failure, suppression or skip) overwrites
  `nominal_date` and `effective_date` with the current occurrence of that period, since the due
  day or month may have changed. `attempt_count` is kept, so the limit is per period.
- One schedule's error never stops the sweep or turns the response into a failure. If even
  recording the failure fails, the schedule stays unmarked and the sweep goes on.
- Errors are logged with the schedule id and a fixed code only.

## Reference

- [Reminder sweep](https://github.com/darthjee/ward/blob/main/backend/src/bank/reminders/reminder-sweep.service.ts)
- [Transfer writer](https://github.com/darthjee/ward/blob/main/backend/src/bank/transfers/transfer.writer.ts)
- [Transfer locks](https://github.com/darthjee/ward/blob/main/backend/src/bank/transfers/transfer-locks.ts)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

See [Sweep](testing.md#sweep).
