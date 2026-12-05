# Routes — Auth → Sessions

[Routes — Auth](../auth.md) holds the introduction, the shared behavior (gate `401`, error
codes, cache policy), the access token cookie and the source files.

Served by `AuthController` (`auth/auth.controller.ts`).

## `POST /auth/login.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `LoginDto` — `{ username: string, password: string }` |
| Success response | `{ user, refreshToken }` + sets `access_token` cookie |
| HTTP status | `200` (default) |

`user` is `{ id, username, email, isAdmin }` — `passwordDigest` and the account `status` are
never serialized.

| Case | Answer |
| --- | --- |
| Unknown username or wrong password (any status) | `401 Invalid username or password` |
| Correct password, user `denied` | `403 USER_DENIED` — `This account has been denied access`; no session, no cookie, no refresh token |
| Correct password, user `pending` | `200` with a session, identical to an approved login (its access tokens are blocked by the gate until approval) |
| Correct password, user `approved` | `200` |

The status is checked only after the password, so it cannot be probed without the password. A
`403` never triggers the frontend `ApiClient`'s refresh-and-retry, and neither do the `401`
answers of the `@Public()` auth routes (the frontend opts them out with `skipAuthRecovery`), so a
wrong password is shown as `Invalid username or password`.

## `POST /auth/register.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `RegisterDto` — `{ username, password, email }` |
| Success response | `{ user, refreshToken }` + sets `access_token` cookie |
| HTTP status | `200` (default) |

Creates a new `auth_users` record, then issues tokens identically to login. The new row's
`status` comes from `UserApprovalConfig#registrationStatus()`: `pending` when
`WARD_USER_APPROVAL_REQUIRED` is exactly `true`, `approved` otherwise. The response
is identical for both: a pending user gets a real session that the gate blocks until approval.
A username or email already taken (including by a denied account, whose row is kept) answers
`409 USERNAME_TAKEN` / `EMAIL_TAKEN`.

## `POST /auth/refresh.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `RefreshTokenDto` — `{ refreshToken: string }` |
| Success response | `{ user, refreshToken }` + sets new `access_token` cookie |
| HTTP status | `200` (default) |

Rotates the refresh token within its session, atomically and single-winner (see
`docs/agents/modules/auth.md`'s "JWT/refresh-token flow"). Check order:

1. Unknown or expired token → `401 Invalid or expired refresh token`.
2. Revoked `rotated` → replay detection (every active token of the user revoked with
   `replay_detected`), then `401`.
3. Revoked for any other reason (`logout`, `password_reset`, `replay_detected`,
   `admin_denied`) → plain `401`.
4. Still active, user `denied` → the presented token is revoked with `admin_denied`, `401`, no
   replay detection.
5. Still active, user `pending` or `approved` → rotated (`rotated` on the presented token,
   session copied onto the new one). A concurrent refresh that lost the rotation → `401`.

## `DELETE /auth/logoff.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` |
| Auth | `@Public()` |
| Request body | `RefreshTokenDto` — `{ refreshToken: string }` |
| Success response | No body |
| HTTP status | `204 No Content` |

Revokes every active refresh token of the presented token's session with `logout` (even when
the presented token itself was already rotated) and clears the `access_token` cookie. Unchanged
for every status.

## `POST /auth/status.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `SessionStatusService`) |
| Auth | `@Public()` |
| Request body | `RefreshTokenDto` — `{ refreshToken: string }` |
| Success response | `{ loggedIn, isAdmin }`, plus `userId` for a logged-in (`approved`) user and `status: 'pending'` for a pending user only |
| HTTP status | `200` (default), always |

| Caller | Response body | Session |
| --- | --- | --- |
| Active session, `approved` | `{ "loggedIn": true, "isAdmin": <bool>, "userId": <number> }` | kept |
| Active session, `pending` | `{ "loggedIn": false, "isAdmin": false, "status": "pending" }` | **kept** |
| Active session, `denied` | `{ "loggedIn": false, "isAdmin": false }` — byte-for-byte the anonymous answer | the presented token is revoked with `admin_denied` |
| Unknown, revoked or expired token | `{ "loggedIn": false, "isAdmin": false }` | — |

Passive otherwise: no rotation, no replay detection, and the `access_token` cookie is not
touched, so a second tab's check never logs the first one out. The pending answer is the one
`loggedIn: false` answer whose session the frontend keeps.
