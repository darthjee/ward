# Bill reminders: API and UI

Part of [the bill-reminders spec](README.md).

## API contract

| Method | Path | Success | Cache class |
|---|---|---|---|
| GET | `/bank/reminders.json` | `200 { "enabled": false, "lead_days": 3 }` | `user-scoped` |
| PATCH | `/bank/reminders.json` | `200`, same shape, after the change | `never` |

The controller is a thin resident `@OwnerScopedController('bank')`, so the routes also exist under
`/orgs/:orgId/bank`. There every caller, member or not, gets the uniform `404`. PATCH declares
`@MinOrgRole(OrgRole.USER)` like other writes; a member passes the guard and then gets the `404`.

PATCH body (read with `@StrictBody()`):

- `enabled`: optional boolean;
- `lead_days`: optional integer, one of `3`, `7`, `14` (strings are rejected);
- at least one of the two;
- anything else, `null`, or an empty body is `400 VALIDATION_FAILED`.

Absent fields keep their stored value, or the default when there is no row. PATCH creates the row
if needed and resets `last_swept_at` to null, so the next sweep call reads the new preference.
Responses carry no email, user id or delivery state. A write invalidates the owner's `/bank` cache
prefix.

## UI contract

A separate **Bill Reminders** section on the personal **My Account** page, built as its own
component. It does not exist in organization context and no organization reminder route is called.
It uses the existing `BankClient` with `getReminders(context)` and
`updateReminders(context, attrs)`.

- A checkbox or switch for `enabled`, and a select with only `3`, `7` and `14` days. The select
  stays visible when disabled.
- Its own save button and its own loading, error and success state. It never needs the current
  password and is not part of the profile save.
- Text: "Email one reminder before an unpaid bill is due. Paid, skipped and archived bills are not
  sent."
- While loading or saving, controls and button are disabled. Loading never shows the defaults as if
  they were the server's answer.
- Save sends `{ enabled, lead_days }` only, and is disabled when nothing changed.
- Success uses the response as the new baseline and shows "Reminder settings saved."
- A failed save keeps the draft, shows the existing inline or page error and clears old success.
- A failed load shows the existing page error and leaves the controls disabled. `401` is handled by
  `ApiClient` and the login modal. No polling, no component retry.
- No recipient address, delivery history or promise that an email will arrive. No browser storage.
  Server values are rendered through React escaping.

## Reference

- [Bank routes](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md)
- [MyAccount.jsx](https://github.com/darthjee/ward/blob/main/frontend/assets/js/components/resources/accounts/pages/MyAccount.jsx)

## Required tests

- Personal GET and PATCH, partial PATCH, every invalid body, and the organization `404` for a
  member and a non-member.
- GET never creates a row.
- UI: loading, both states and all lead values, unchanged save, success, `400`, `5xx` and network
  failure, failed load, no organization control, and profile saving unaffected.
