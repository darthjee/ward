# Architecture — Frontend → Auth flow

Part of the [Frontend architecture](../frontend.md).

## Auth flow

`client/auth/AccountsClient.js` wraps every `auth` route the backend exposes — see
`docs/agents/modules/auth.md` for the request/response contract, not duplicated here:

- `register(fields)` — `POST /auth/register.json`
- `login({ username, password })` — `POST /auth/login.json`
- `refresh(refreshToken)` — `POST /auth/refresh.json`
- `logout(refreshToken)` — `DELETE /auth/logoff.json`
- `status(refreshToken)` — `POST /auth/status.json`
- `recover(email)` / `resetPassword(fields)` — `POST /auth/recover.json` / `POST /auth/reset-password.json`
- `createAuthorizationRequest(username)`, `pollAuthorizationRequest(uuid, pollToken)`,
  `listAuthorizationRequests()`, `authorizeAuthorizationRequest(uuid, password)`,
  `denyAuthorizationRequest(uuid)` — the device-authorization flow's five endpoints (see
  `docs/agents/modules/auth/device-authorization.md`)

`register`/`login`/`refresh` and a winning `pollAuthorizationRequest` all persist the response's
`refreshToken` via `client/auth/AuthSession.js` before resolving; `logout` clears it unconditionally,
even when the request itself fails, so the client-side session always ends. `AuthSession` is a
thin `localStorage` wrapper (`get`/`set`/`clear`/`isLoggedIn`) around a single key — the access
token itself is never touched by the frontend at all, since the backend sets it as an `httpOnly`
cookie (see `docs/agents/modules/auth/jwt-refresh.md`).

`client/api/ApiClient.js` recovers from a `401` before surfacing it to callers: it
reads the stored refresh token, calls `POST /auth/refresh.json` directly (a plain internal
request, not through `AccountsClient`, to avoid a circular import), persists the renewed
`refreshToken`, and retries the original request exactly once. If there is no stored refresh
token, or the refresh call itself fails (invalid/expired/already-revoked refresh token) or the
retried request comes back `401` again, `ApiClient` treats the session as expired: it clears
`AuthSession`, opens the login modal in Password mode via `client/events/LoginModalEvents.js`, and
**rejects** the original call with the original (first) `401`'s `ApiError`, marked
`sessionExpired: true` (see [API errors](api-errors.md)). It never resolves `undefined`.

Refresh tokens are single-use (a replayed one revokes every session), so refreshes are
coordinated:

- **One refresh per tab** — `client/api/refreshSession.js` keeps a single in-progress promise that
  every concurrent `401` awaits; it is released once it settles.
- **Stale token** — `ApiClient` records the token stored when each request is sent. If the stored
  one differs by the time the `401` arrives, the request is retried without refreshing.
- **Across tabs** — the refresh runs under a Web Lock (`client/api/RefreshLock.js`) and re-reads
  the token inside it. Without `navigator.locks` it runs unlocked, keeping only the per-tab
  guarantees.

A token that changed or was removed while a refresh was in flight (logout, new login) is never
overwritten or cleared: the request is retried with the newer token, or treated as expired if
none is stored. A rejected shared refresh rejects each waiting call with its own `401`; if the
refresh call itself throws (network error), they reject with that error and the session is kept.

Every `ApiClient` method (`getJson`, `postJson`, `deleteJson`, `patchJson`) accepts a trailing
`{ skipAuthRecovery: true }` option. With it, a `401` skips the whole recovery above and rejects
as a plain `ApiError`, with no refresh request, no retry and no `AuthSession` or modal change.
`AccountsClient`'s `@Public()` methods — `register`, `login`, `refresh`, `status`, `recover`,
`resetPassword`, `createAuthorizationRequest` and `pollAuthorizationRequest` — all pass it,
since a `401` there is a real credential error (e.g. a wrong password), not an expired session.
The authenticated methods (e.g. `logout`) keep the default recovery.

### Login modal

`components/common/loginModal/LoginModal.jsx` is the single, route-independent entry point for
every auth interaction — standalone login/register pages no longer exist. It is opened/closed
via the shared `client/events/LoginModalEvents.js` bus (from the header, from `ApiClient`'s
session-expired handling above, or from `components/common/ModalRedirect.jsx`, which the
`#/login` and `#/register` hash routes resolve to so a direct link still opens the modal in the
right mode) and driven by `LoginModalController`/`useLoginModal`/`useDeviceCountdown`. Its modes:

- **Password** / **Register** — the classic username/password flows; both converge on the same
  success path: re-check `status.json` through `AuthStatus.refresh` (see [User approval](user-approval.md)),
  close the modal, redirect home. A `403 USER_DENIED` login shows **"This account has been
  denied access."** and a wrong password shows the backend's **"Invalid username or password"**
  (`LoginErrorMessages.forLogin` maps `error.code` to a frontend message, falling back to
  `error.message` for other codes, e.g. `401 UNAUTHORIZED`).
- **Recover** / **Set-new-password** — `AccountsClient.recover`/`resetPassword`; the modal stays
  open on a neutral/success result panel instead of redirecting.
- **Authorize-with-logged-device** — drives `AccountsClient.createAuthorizationRequest` then
  hands off to `utils/polling/AuthorizationRequestPoller.js`, which polls
  `pollAuthorizationRequest` on a 5s cadence until the request is approved, rejected
  (`denied`/`expired`/`logged`), or a `404` (`notFound`) is thrown; a winning `approved` poll
  converges on the same success path as Password/Register. The modal shows a waiting panel with a
  countdown (driven by a 1s ticker down to the request's `expiresAt`) while polling, then its own
  terminal panel.

The approving device reviews and resolves open requests from the "My account" page
(`components/resources/accounts/pages/AuthorizationRequests.jsx` +
`AuthorizationRequestsController`/`AuthorizationRequestsHelper`), which calls
`AccountsClient.listAuthorizationRequests`/`authorizeAuthorizationRequest`/
`denyAuthorizationRequest` — see `docs/agents/modules/auth.md` for the backend contract behind
all of this.

`components/common/header/Header.jsx` keeps `loggedIn`/`isAdmin`/`pending` state in sync with
the shared `client/events/AuthEvents.js` bus (via `useAuthEffect`, confirmed at mount time through
`HeaderController#checkStatus`, which delegates to `AuthStatus.refresh`) rather than only reading
`AuthSession.isLoggedIn()` once at render time, so it reacts to any auth-state change (login,
logout, or a winning device-authorization poll) independently of a page redirect. It shows a
Login nav link when logged out, a Logout action when logged in, and no auth links while the
session is pending approval. Logging out calls
`AccountsClient.logout` and redirects home regardless of whether the request succeeded, since
`AccountsClient.logout` already clears `AuthSession` unconditionally.
