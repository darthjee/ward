# Settings component

Build the section under `components/resources/accounts/pages/`, split like the other pages.

**`BillReminderSettings.jsx`** holds the state, builds the controller once (`useMemo`), loads on
mount through an exported `buildLoadEffect(controller)` (as `AuthorizationRequests` does) and
returns `BillReminderSettingsHelper.render(state, handlers)`.

State: `loading` (starts `true`), `saving`, `enabled`, `leadDays` (number, `null` until loaded),
`baseline` (`{ enabled, leadDays }`, `null` until loaded), `fieldErrors`, `submitError`,
`success`. Keep it in few `useState` objects if that keeps the controller constructor small.

**`BillReminderSettingsController.js`** (client injectable, default `BankClient`, always
`PERSONAL`):

- `load()`: copy only `enabled` and `lead_days` into draft and baseline. On failure set
  `submitError` and leave `baseline` `null`; on `isSessionExpired` show nothing. Always clear
  `loading`. No retry.
- `save(draft)`: do nothing when not loaded, saving or unchanged. Otherwise clear errors and
  success, set `saving`, send `{ enabled, lead_days }`. On success reset draft and baseline from
  the response and set `success`. On failure keep draft and baseline. Always clear `saving`.
- Errors: `400` with a `details` entry starting with `lead_days` goes to `fieldErrors.leadDays`;
  every other error goes to `submitError`; session expiry is ignored.

**`BillReminderSettingsHelper.jsx`** renders:

- heading "Bill Reminders" and the text "Email one reminder before an unpaid bill is due. Paid,
  skipped and archived bills are not sent.";
- error and success alerts through `FormFieldsHelper.renderSubmitError` / `renderSuccess`
  ("Reminder settings saved.");
- its own `<form>` with a checkbox and a `form-select` offering only `3`, `7`, `14` days, always
  visible, with the inline `invalid-feedback` for `leadDays`;
- its own submit button, disabled while loading, saving, not loaded or unchanged.

Controls are disabled while `loading`, `saving` or `baseline === null`. While loading, show a
"Loading reminder settings" line. So that `3` never looks like the server's answer, the select
holds an empty placeholder option only while `baseline` is `null`.

Handlers: checkbox uses `event.target.checked`; select stores `Number(event.target.value)`; any
edit clears `success` and the field error; submit calls `preventDefault`.

Use module-level `renderX` functions for the optional blocks, a `Map` for any keyed lookup, and
keep complexity at 10 or less.

Specs:

- Controller: both load shapes (`false`/`3`, `true`/`7`); load failure; save payload for enable,
  disable and each lead value; unchanged and not-loaded saves send nothing; success resets the
  baseline and ignores extra response fields; `400` on `lead_days`, other `400`, `403`, `404`,
  `500` and network failures keep the draft and clear success; session expiry shows nothing.
- Helper: texts and options; loading, load-failed, saving, unchanged and dirty disabled states;
  alerts and inline error; handlers; no email or delivery text.
- Component: default loading state passed to the helper; handlers delegate; `buildLoadEffect`
  calls `load()`.

## Files to Change

- `frontend/assets/js/components/resources/accounts/pages/BillReminderSettings.jsx` (new)
- `frontend/assets/js/components/resources/accounts/pages/controllers/BillReminderSettingsController.js` (new)
- `frontend/assets/js/components/resources/accounts/pages/helpers/BillReminderSettingsHelper.jsx` (new)
- `frontend/specs/assets/js/components/resources/accounts/pages/BillReminderSettingsSpec.js` (new)
- `frontend/specs/assets/js/components/resources/accounts/pages/controllers/BillReminderSettingsControllerSpec.js` (new)
- `frontend/specs/assets/js/components/resources/accounts/pages/helpers/BillReminderSettingsHelperSpec.js` (new)
