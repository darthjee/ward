# Ledger "Scheduled" marker

Add `ScheduledMarker`, a component that returns `null` unless `transaction.transfer.schedule_id` is a number, and otherwise renders a "Scheduled" badge linking to `<ui>/transfer-schedules/:scheduleId`. Render it beside the existing transfer badge from `TransferMarker`, so every ledger that shows the transfer marker gets it. Read the id through a small `scheduleIdOf(row)` in `transferRow.js`, treating a missing value (a cached response) as `null`.

Relies on: [api-ui.md](../../../specs/recurring-transfers/api-ui.md#transaction-marker), [api-ui.md](../../../specs/recurring-transfers/api-ui.md#screens), [testing.md](../../../specs/recurring-transfers/testing.md#frontend)

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/ScheduledMarker.jsx` — new component.
- `.../common/transfers/TransferMarker.jsx` — render it next to the transfer badge.
- `.../common/transfers/controllers/transferRow.js` — `scheduleIdOf`.
- `frontend/specs/...` — `ScheduledMarkerSpec.js`, updates to the `TransferMarker` and `transferRow` specs: id, `null`, missing `schedule_id`, unlinked row, personal and organization hrefs (`specs/support/linkedRow.js` accepts the extra value if needed).
