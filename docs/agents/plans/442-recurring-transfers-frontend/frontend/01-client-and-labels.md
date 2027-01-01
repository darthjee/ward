# Client, section base and labels

Add the HTTP client, the section base constant and the readable labels that the later steps share.

- `TransferSchedulesClient` is a standalone plain object (like `BillsClient`), context first. Methods: `listSchedules(context, page)`, `getSchedule`, `createSchedule`, `updateSchedule`, `deleteSchedule`, `pauseSchedule`, `resumeSchedule`, `stopSchedule`, `listOccurrences(context, id, page)`, `skipOccurrence(context, id, nominalDate)`, `unskipOccurrence(context, id, nominalDate)`.
- Bodies go through `whitelist`: create keys are `source_account_id`, `destination_account_id`, `amount`, `description`, `notes`, `frequency`, `due_day`, `due_month`, `starts_on`, `ends_on`; update keys are the same without `frequency`. `null` is kept, `undefined` dropped. No owner field is ever sent. Omitting or nulling blank values is decided by the form (step 03).
- `pause` / `resume` / `stop` / `skip` post `{}`.
- Labels are `Map`s with a readable fallback, never the raw code: status, frequency, occurrence state (`generated`, `skipped`, `suppressed`, `failed`), reason (`account_archived`, `account_unavailable`, `currency_mismatch`, `write_failed`) and `blocked_reason` (the first three).
- Also a `scheduleTitle(schedule)` (description, else "source → destination") and an account label that shows "Unavailable account" for `null` and an "(archived)" suffix.

Relies on: [api-ui.md](../../../specs/recurring-transfers/api-ui.md#routes), [api-ui.md](../../../specs/recurring-transfers/api-ui.md#request-bodies), [api-ui.md](../../../specs/recurring-transfers/api-ui.md#responses), [security-operations.md](../../../specs/recurring-transfers/security-operations.md#ownership-and-roles)

## Files to Change
- `frontend/assets/js/client/bank/TransferSchedulesClient.js` — new client.
- `frontend/assets/js/components/resources/bank/common/sections.js` — add `TRANSFER_SCHEDULES_BASE = '/bank/transfer-schedules'`.
- `frontend/assets/js/components/resources/bank/transfer_schedules/common/scheduleLabels.js` — new labels and title helpers.
- `frontend/specs/...` — `client/bank/TransferSchedulesClientSpec.js` (paths in both contexts, whitelisting, `null` kept), labels spec, `sectionsSpec.js` update.
