# Architecture — Frontend → API errors

Part of the [Frontend architecture](../frontend.md).

## API errors

Any failure from `client/api/ApiClient.js` rejects with a `client/api/ApiError.js`, built from
the backend's standard error body (`{ error: { code, message, details? }, statusCode, timestamp }`
— see `architecture/backend.md`'s `## Error responses` section for the format and the
status-to-code mapping):

- `status` — the HTTP status of the response.
- `message` — `error.message`, human-readable and safe to show in the UI. When the body carries
  none (empty or non-JSON body, e.g. a proxy-generated error page), it falls back to the
  response's `statusText`, then to `'Request failed'`, so it is never `undefined`.
- `code` — `error.code` (e.g. `USERNAME_TAKEN`, `EMAIL_TAKEN`, `VALIDATION_FAILED`, `NOT_FOUND`);
  prefer branching on it over matching `message` text. `undefined` when the body carries none.
- `details` — `error.details`, the full list of validation messages; only present on validation
  failures, `undefined` otherwise.
- `sessionExpired` — boolean, `false` by default; `true` only on the rejection `ApiClient` raises
  after a failed session recovery (see [Auth flow](auth-flow.md)). The `client/api/isSessionExpired.js` helper
  (`isSessionExpired(error)`) returns `true` only for an `ApiError` with this flag. Consumers
  use it, **not** `status === 401`, because a public-route `401` is a real error that must be
  shown.

**Consumers stay silent on session expiry**: the login modal is already open, so a
`sessionExpired` rejection is never shown as an error. The consumer resets its
pending/loading/confirm state and returns. In the bank pages, `classifyError` returns the
`sessionExpired` kind for it, and `runLoad` reports nothing.

A **403** also fires `PermissionEvents.emitForbidden()`, which refreshes the role (see
[Permissions](owner-context.md#permissions-organization-roles)). In the bank pages, `classifyError`
(`bank/common/bankErrors.js`) maps a 403 to the **`forbidden`** kind, with the message
`PERMISSION_DENIED_MESSAGE` ("You don't have permission to do this", exported by
`PermissionDenied.jsx`). `BankErrorAlert` renders it as a plain danger alert with **no Retry**
(Retry is only for the `transient` kind). The organization rename form shows the same message
on a 403.
