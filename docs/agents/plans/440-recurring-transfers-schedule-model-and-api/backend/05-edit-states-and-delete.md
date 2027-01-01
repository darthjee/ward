# Edit, states and delete

`PATCH`, `pause`, `resume`, `stop`, `DELETE` and the effect of deleting an account. Every write
locks the schedule row first, then the accounts.

Relies on:

- [States](../../../specs/recurring-transfers/lifecycle.md#states)
- [Edits](../../../specs/recurring-transfers/lifecycle.md#edits)
- [Delete](../../../specs/recurring-transfers/lifecycle.md#delete)
- [Account changes](../../../specs/recurring-transfers/lifecycle.md#account-changes)
- [Request bodies](../../../specs/recurring-transfers/api-ui.md#request-bodies)
- [Errors](../../../specs/recurring-transfers/api-ui.md#errors)
- [Eligibility](../../../specs/recurring-transfers/recurrence.md#eligibility)
- [Generating one occurrence](../../../specs/recurring-transfers/execution.md#generating-one-occurrence)
- [Lifecycle tests](../../../specs/recurring-transfers/testing.md#lifecycle-and-generated-pairs)

## Files to Change

In `backend/src/bank/transfer-schedules/`:

- `dto/update-transfer-schedule.dto.ts`: no `frequency` or `status`; empty body is `400`.
- `schedule-lock.ts`: the schedule-then-accounts lock, reused by step 6 and the sweep.
- `transfer-schedule-lifecycle.service.ts`: PATCH (accounts validated only when `amount` or an
  account id is sent; `currency` rules; floor moves only when `due_day`, `due_month` or
  `starts_on` change; clear `last_swept_on`), states and no-ops, delete; deadlocks through
  `mapDeadlock`.
- `transfer-schedules.controller.ts`: the five routes.

Also:

- `backend/src/core/http/error-codes.ts`: `SCHEDULE_STOPPED`.
- `backend/src/bank/accounts/account.service.ts`: `mapDeadlock` around the account delete (the
  schedules go by FK cascade).
- `backend/tests/bank/transfer-schedules/`, `backend/tests/bank/accounts/`: transitions, edits,
  roles, invalidation, account delete, lock order.
