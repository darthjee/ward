# Auth — JWT/refresh-token flow

Access and refresh tokens, sessions and the session-lookup gate. Part of the [Auth module](../auth.md).

## JWT/refresh-token flow

- **Access token**: JWT (`@nestjs/jwt`), signed with `WARD_SECRET_KEY` (via `ConfigService`,
  never read directly). `JwtGuard` verifies against the current key first, then each retired
  key in `WARD_PREVIOUS_SECRET_KEYS` (resolved by `core/config/secret-keys.ts`), so the key can be
  rotated without logging users out — see the rotation runbook in
  `docs/agents/environment-variables.md`. Expiry is configurable via `WARD_ACCESS_TOKEN_TTL_MS` (milliseconds;
  defaults to `900000`, 15 minutes, when unset) — see `docs/agents/environment-variables.md`. Set
  as an `httpOnly` + `Secure` + `SameSite=Strict` cookie (`access_token`), whose `maxAge` is
  driven by the same env var — never returned in the response body. The payload
  (`core/auth/access-token-payload.ts`'s `AccessTokenPayload`) is `{ sub, sid, username, isAdmin }`:
  `sid` is the `sessionUuid` of the refresh-token row the token was minted with (set by
  `TokenService#issueTokens` on login, register, refresh and a winning device poll).
  `username`/`isAdmin` are informational for the frontend; the backend does not trust them (see
  "Session-lookup gate" below).
- **Refresh token**: a random 48-byte hex string, 7 day expiry, returned in the response body
  and persisted only as a SHA-256 hash. Login, register and a winning device poll each start a
  **new session** (`randomUUID()`, `startedAt = now`). **Rotated on every use**:
  `POST /auth/refresh.json` (`TokenService#rotateTokens`) copies the session onto the
  replacement token, in **one transaction**: it inserts the replacement first, then revokes the
  presented row with `rotated` through a conditional update (`WHERE id = ? AND revoked_at IS
  NULL`). If that affects no row, a concurrent refresh already won: the transaction rolls back
  and the loser gets `401`, so a session never forks and has at most one active row. Check
  order: unknown or **expired** → `401`; revoked `rotated` → replay detection (every active
  token of the user is revoked with `replay_detected`) then `401`; revoked for any other reason
  → plain `401`; a denied user's still-active token → revoked with `admin_denied`, `401`. Only
  `rotated` triggers replay detection.
- **Logout ends the whole session**: `DELETE /auth/logoff.json` resolves the presented token's
  `sessionUuid` (whatever the token's own state, so a stale rotated token still works), revokes
  every active row of that session with `logout`, and clears the `access_token` cookie. Other
  sessions of the user are untouched. Through the gate below, the session's access tokens stop
  working on their next request.
- **Registration also logs in**: `POST /auth/register.json` issues a token pair immediately on
  success, same as login/refresh (per the issue's "issued on login/register/refresh" flow) —
  there's no separate "register, then log in" round trip.

### Session-lookup gate

`JwtGuard` (`core/auth/jwt.guard.ts`) makes the user's **current DB state** decide every
non-`@Public()` request:

1. Missing `access_token` cookie → `401 Missing access token`.
2. Signature/expiry check against the current and previous secret keys.
3. Claims: `sid` must be a well-formed UUID string and `sub` an integer. An access token without
   `sid` is simply invalid; there is no transition path.
4. `findActiveSessionUser(sid)` (through the Core-owned `SESSION_LOOKUP` port,
   `core/auth/session-lookup.ts`) must return a user with `id === sub`.
5. `request.user = { sub, sid, username, isAdmin }`, with `username`/`isAdmin` from the **DB
   row**, not from the JWT claims.

Every rejection in steps 2–4 answers the same `401 Invalid or expired access token`; a lookup
error propagates as `500`, never a misleading `401`.

`core/` never imports `auth/`, so Core owns the `SESSION_LOOKUP` token and `SessionLookup`
interface, and `AuthModule` provides the implementation (`{ provide: SESSION_LOOKUP,
useExisting: SessionService }`, exported). `SessionService#findActiveSessionUser`
(`auth/sessions/session.service.ts`) is one indexed query: `auth_users` joined to `auth_refresh_tokens`
on `session_uuid`, requiring the row to be unrevoked and unexpired and the user to be
**`approved`** — an in-module join, so it does not break the no-cross-module-JOIN rule. That
single condition makes pending and denied users anonymous to every business endpoint (see
[User approval](user-approval.md)).

With the gate, these take effect on the **next request** of every affected session, not after
the access-token TTL:

| Event | Effect |
|---|---|
| Logout | That session's access tokens get `401` |
| Password reset | Every session of the user gets `401` |
| Replay detection | Every session of the user gets `401` |
| Admin deny | Every session of the user gets `401` |
| Admin demotion (`is_admin` set to false — a DB change, no endpoint edits it) | `@AdminOnly()` routes answer `403` |
| Admin approve | A pending user's existing access token starts passing |

Cost: one indexed DB lookup per authenticated request, accepted as the price of immediate
revocation (see [Security](../../architecture/security.md#session-lookup-gate)).
