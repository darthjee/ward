# Detail page, actions and history

Register `/bank/transfer-schedules/:scheduleId` and build the page.

**Content**
- Every field of the schedule (accounts, amount, frequency, due day, due month, start and end, status, description, notes, created / updated), next occurrence (nominal and effective dates) and the blocked warning.
- Occurrence history, newest first, paginated by `?page=N`: nominal and effective dates, readable state and reason.
- Account link only when `transfer_id` and `source_account` are non-null and `SECTION_BY_TYPE` knows the type: `ledgerPageHref(context, base, source_account.id, 1)`.

**Actions**

| Status | `WRITE` | `DELETE` |
| --- | --- | --- |
| `active` | Edit, Pause, Stop, Skip next | Delete, Unskip |
| `paused` | Edit, Resume, Stop | Delete, Unskip |
| `stopped` | none | Delete only |

- Readers see no write control.
- Skip next only when `next_occurrence` is not `null` and its nominal date is at most 366 days after the UTC today.
- Unskip on a `skipped` row whose nominal date is the UTC today or later.
- Only Stop and Delete ask for confirmation (`ConfirmModal`), saying existing transfers are kept.
- Buttons are disabled while a request is pending.

**Outcomes**
- Success reloads the schedule and history; Delete returns to the list.
- A `409` reloads the record and shows the message.
- Any failed Skip or Unskip (including `422` and `409` from a stale `next_occurrence`) reloads the schedule and history and shows the message. The action message is kept separate from the load error so the reload does not wipe it.
- A `404` from a load or from the reload after an action shows `NotFound`; `403` shows the permission message; transient errors offer Retry.

Relies on: [api-ui.md](../../../specs/recurring-transfers/api-ui.md#screens), [api-ui.md](../../../specs/recurring-transfers/api-ui.md#responses), [lifecycle.md](../../../specs/recurring-transfers/lifecycle.md#states), [lifecycle.md](../../../specs/recurring-transfers/lifecycle.md#skip), [lifecycle.md](../../../specs/recurring-transfers/lifecycle.md#delete), [recurrence.md](../../../specs/recurring-transfers/recurrence.md#next-occurrence), [testing.md](../../../specs/recurring-transfers/testing.md#frontend)

## Files to Change
- `frontend/assets/js/utils/routing/routes.js`, `frontend/assets/js/components/helpers/AppHelper.jsx` — `bank-transfer-schedule`.
- `.../transfer_schedules/common/scheduleDates.js` — `utcToday(now)` and the 366-day / today-or-later checks.
- `.../transfer_schedules/pages/BankTransferScheduleDetail.jsx` — new page.
- `.../transfer_schedules/pages/hooks/useScheduleDetail.js` — schedule and history load.
- `.../transfer_schedules/pages/controllers/ScheduleActionsController.js` — actions and error handling.
- `.../transfer_schedules/pages/helpers/BankTransferScheduleDetailHelper.jsx` and `ScheduleHistoryHelper.jsx` — rendering.
- `.../transfer_schedules/common/ScheduleActions.jsx` — the action buttons, a component of its own.
- `frontend/specs/...` — mirrors, plus route specs: actions per status and role, confirmations, skip / unskip and their failure reload, UTC boundaries, links with `null` values, `404`, `409`.
