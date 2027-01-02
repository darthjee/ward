# In-app flag on the reminder preference

- DTO: add `in_app_enabled` with `@IsOptionalNonNull()` and `@IsBoolean()`.
- Service: add `in_app_enabled` to `ReminderPreferenceResponse` and `DEFAULTS` (`false`) and `inAppEnabled` to `Changes`, `get`, `#changesOf` and `#create`. The 400 message names all three fields. Each field changes alone, and every write keeps resetting `lastSweptAt`.
- `#changesOf` gains a third conditional spread; keep it within the complexity limit of 10.
- Update the JSDoc that says "two fields" or "neither". The controller needs no change.
- Specs: update the exact-shape assertions. Add: defaults with no row created; each channel flag changes alone, in both directions; an in-app-only write creates the row with `enabled: false`; an in-app write resets the cursor; `400` for `null`, string and numeric `in_app_enabled`, empty and unknown bodies; existing bodies still work. Keep the organization `404` and cache header tests, with an `in_app_enabled` body among the organization cases.

Relies on: [api.md, Preference](../../../specs/in-app-notification-center-delivery-of-bill-reminders/api.md#preference) and [model.md, Preference](../../../specs/in-app-notification-center-delivery-of-bill-reminders/model.md#preference)

## Files to Change

- `backend/src/bank/reminders/dto/update-reminder-preference.dto.ts`
- `backend/src/bank/reminders/reminder-preference.service.ts`
- `backend/tests/bank/reminders/reminder-preference.service.spec.ts`
- `backend/tests/bank/reminders/reminders.e2e-spec.ts`
