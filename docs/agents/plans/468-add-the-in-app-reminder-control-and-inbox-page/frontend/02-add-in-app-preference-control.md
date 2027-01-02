# Add the In-app preference control

Extend the existing Bill Reminders section; keep one form and one Save.

- `BillReminderSettings.jsx`: add `inAppEnabled: false` to the initial state, add an `onInAppEnabledChange` handler, and pass all three values to `controller.save`.
- `BillReminderSettingsController.js`: `hasChanges` also compares `inAppEnabled`; `toPreferences` reads `in_app_enabled`; `save` always sends `enabled`, `in_app_enabled` and `lead_days`.
- `BillReminderSettingsHelper.jsx`: two checkboxes labelled **Email** (existing id `bill-reminders-enabled`) and **In-app** (`bill-reminders-in-app-enabled`), rendered by one private `renderCheckbox` function. The lead-time select stays shared.
- Copy: stop describing reminders as email only and promise no delivery, for example "Choose how Ward tries to remind you once before an unpaid bill is due. Paid, skipped and archived bills are not included."
- Loading, saving, failed-load disabling, error and success states stay as they are. Nothing is defaulted from or stored in the browser.

Specs: each checkbox saves on its own without changing the other, the lead time is shared, Save is enabled when any of the three differs, and load and save failures.

Relies on: [frontend.md: Preference control](../../../specs/in-app-notification-center-delivery-of-bill-reminders/frontend.md#preference-control), [api.md: Preference](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#preference), [product.md: Channels](../../../specs/in-app-notification-center-delivery-of-bill-reminders/product.md#channels)

## Files to Change
- `frontend/assets/js/components/resources/accounts/pages/BillReminderSettings.jsx` — state and handler.
- `frontend/assets/js/components/resources/accounts/pages/controllers/BillReminderSettingsController.js` — third value.
- `frontend/assets/js/components/resources/accounts/pages/helpers/BillReminderSettingsHelper.jsx` — two checkboxes and copy.
- `frontend/specs/assets/js/components/resources/accounts/pages/BillReminderSettingsSpec.js` — initial state and handlers.
- `frontend/specs/assets/js/components/resources/accounts/pages/controllers/BillReminderSettingsControllerSpec.js` — three values.
- `frontend/specs/assets/js/components/resources/accounts/pages/helpers/BillReminderSettingsHelperSpec.js` — checkboxes and copy.
