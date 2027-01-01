# Occurrences, skip and unskip

The occurrence history and the skip routes.

Relies on:

- [Skip](../../../specs/recurring-transfers/lifecycle.md#skip)
- [Routes](../../../specs/recurring-transfers/api-ui.md#routes)
- [Errors](../../../specs/recurring-transfers/api-ui.md#errors)
- [Responses](../../../specs/recurring-transfers/api-ui.md#responses)
- [Occurrences model](../../../specs/recurring-transfers/model.md#occurrences)
- [Retries](../../../specs/recurring-transfers/execution.md#retries)
- [Lifecycle tests](../../../specs/recurring-transfers/testing.md#lifecycle-and-generated-pairs)

## Files to Change

In `backend/src/bank/transfer-schedules/`:

- `transfer-occurrence.query.ts`: paged history, newest first; one batched owner-scoped query
  for the account of each pair's source (negative) transaction.
- `transfer-occurrence.service.ts`: skip (turns a `failed` row into `skipped` with the current
  dates; idempotent) and unskip (clears `last_swept_on`), under the step 5 lock; a duplicate-key
  clash is mapped, not a `500`.
- `transfer-occurrence-response.ts`.
- `transfer-schedules.controller.ts`: the three routes; an invalid `:nominalDate` is `404`.

Also:

- `backend/src/core/http/error-codes.ts`: `INVALID_OCCURRENCE`,
  `OCCURRENCE_ALREADY_RECORDED`, `OCCURRENCE_NOT_SKIPPED`.
- `bank.module.ts`, `bank-module.loader.ts`: wiring.
- `backend/tests/bank/transfer-schedules/` and support fakes: skip rules, roles, pagination,
  `source_account` after a source edit, no second pair per period after a due-day edit.
