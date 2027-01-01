# New and edit form

Register `/bank/transfer-schedules/new` and `/bank/transfer-schedules/:scheduleId/edit` (`new` listed before any `:scheduleId` row) and build both pages on one hook, helper and controller.

**Access and loading**
- Gate on `ACTIONS.WRITE`, with the unknown-role behaviour of `useManageAccountsGate` (loading, no request) and the permission message when forbidden. That hook is admin-level, so do not reuse it as is.
- Load `regular`, `debt` and `investment` accounts with `archived: true` (see the index Notes); edit also loads the schedule. `404` gives `NotFound`.
- A `stopped` schedule shows a readable message with a link to the detail, not the form.

**Fields**
- Source and destination selects, grouped by type (reuse `groupDestinations`). Options are active accounts; destinations also match the chosen source's currency (the saved `currency` when the source is unavailable) and exclude the source. Edit always keeps the current accounts listed, labelled archived or unavailable.
- Changing the source clears a chosen destination that is no longer eligible.
- Amount (labelled with the chosen source's currency, parsed with `parseAmount`), frequency (read-only on edit), due day (1–31), due month (only when `yearly`), start date, optional end date, optional description (255) and notes (2000).
- Hint: a weekend date moves to the next Monday, and past dates are not created.

**Create body**
- Blank `starts_on`, `ends_on`, `description` and `notes` are omitted. `due_month` only when `yearly`.

**Edit body (changed fields only)**
- Compare amounts by value (`150` equals `150.00`).
- Also send `amount` when `blocked_reason` is `currency_mismatch` or the chosen source's currency differs from the saved `currency`.
- Blanked `description`, `notes` or `ends_on` send `null`; a blank start date is omitted.
- Untouched account selects are omitted, including unavailable or archived ones, so notes or `ends_on` can still be saved. Once either account changes, both selects need a value.
- An empty change set sends no request and opens the detail page.

**Outcome**
- Success opens the detail page.
- `400` / `422` keep the typed values and show a readable message.
- `409` on create keeps the typed values. `409` on edit reloads the schedule, resets the fields from it and keeps the message visible (a now stopped schedule shows the stopped message together with it).
- `404` shows `NotFound`; session expired only clears `pending`. The submit button is disabled while pending.

Relies on: [api-ui.md](../../../specs/recurring-transfers/api-ui.md#screens), [api-ui.md](../../../specs/recurring-transfers/api-ui.md#request-bodies), [api-ui.md](../../../specs/recurring-transfers/api-ui.md#errors), [lifecycle.md](../../../specs/recurring-transfers/lifecycle.md#edits), [lifecycle.md](../../../specs/recurring-transfers/lifecycle.md#account-changes), [testing.md](../../../specs/recurring-transfers/testing.md#frontend)

## Files to Change
- `frontend/assets/js/utils/routing/routes.js`, `frontend/assets/js/components/helpers/AppHelper.jsx` — `bank-transfer-schedule-new` / `-edit`.
- `.../transfer_schedules/pages/BankTransferScheduleNew.jsx`, `BankTransferScheduleEdit.jsx` — new pages.
- `.../transfer_schedules/pages/hooks/useScheduleForm.js` — state, gate, load (distinct from the existing `common/form/hooks/useScheduleForm.js`; pick a name such as `useTransferScheduleForm.js` to avoid confusion).
- `.../transfer_schedules/pages/controllers/scheduleFields.js` and `scheduleAccounts.js` — validation, create body, changed-fields diff, account options.
- `.../transfer_schedules/pages/controllers/ScheduleFormController.js` — submit and errors.
- `.../transfer_schedules/pages/helpers/BankTransferScheduleFormHelper.jsx` — rendering (reuse `AccountFormInput` / `AccountFormSelect` where they fit; grouped account selects need `<optgroup>`).
- `frontend/specs/...` — mirrors of all the above, plus route specs: currency filtering, yearly month, frequency read-only, diff rules, forced `amount`, `null` accounts, stopped, unchanged save, `400` / `422` / `409` / `404`.
