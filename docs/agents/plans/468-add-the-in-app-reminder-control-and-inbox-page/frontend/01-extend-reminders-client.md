# Extend the reminders client

In `client/bank/RemindersClient.js`:

- Add `in_app_enabled` to `REMINDER_FIELDS`, giving `['enabled', 'in_app_enabled', 'lead_days']`.
- Add `listReminderNotifications(context, page = 1)`: `GET /bank/reminder-notifications.json?page=<page>` through `contextPath`. The response is `{ notifications: [{ id, bill_name, account_name, nominal_date, amount, currency, read }], pagination: { page, per_page, total_pages, total_count } }`. Send no other query parameter, since unknown ones are a `400`.
- Add `markReminderNotificationRead(context, id)`: `PATCH /bank/reminder-notifications/:id.json` with a body of exactly `{ read: true }`, built by the client and not taken from the caller.
- Update the JSDoc (preference types gain `in_app_enabled`) and the list of `RemindersClient` methods in the `BankClient` description.

Specs: paths, methods and bodies of the two new calls, their exposure through `BankClient`, and `in_app_enabled` kept by the preference whitelist.

Relies on: [api.md: Preference](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#preference), [api.md: List](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#list), [api.md: Mark read](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#mark-read)

## Files to Change
- `frontend/assets/js/client/bank/RemindersClient.js` — new field and two calls.
- `frontend/assets/js/client/bank/BankClient.js` — JSDoc only.
- `frontend/specs/assets/js/client/bank/RemindersClientSpec.js` — new and updated cases.
