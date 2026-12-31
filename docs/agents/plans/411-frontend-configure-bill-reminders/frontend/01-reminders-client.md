# Reminders client

Add `getReminders(context)` and `updateReminders(context, attrs)` to `BankClient`, following the
existing sub-client pattern (`TransfersClient`): a `RemindersClient` object spread into
`BankClient`.

- Paths built with `contextPath(context, '/bank/reminders.json')`.
- `updateReminders` calls `ApiClient.patchJson` with `whitelist(attrs, ['enabled', 'lead_days'])`
  (from `accountBodies.js`), so `false` is kept and extra keys are never sent.
- Follow the plain-object shape with JSDoc, and mention the reminder calls in the `BankClient`
  class description.

Specs: GET path and method; PATCH path, method and exact body (including `enabled: false`);
extra keys such as `email` or `user_id` dropped; both methods reachable through `BankClient`.

## Files to Change

- `frontend/assets/js/client/bank/RemindersClient.js` (new)
- `frontend/assets/js/client/bank/BankClient.js`
- `frontend/specs/assets/js/client/bank/RemindersClientSpec.js` (new)
