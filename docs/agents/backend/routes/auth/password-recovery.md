# Routes — Auth → Password recovery

[Routes — Auth](../auth.md) holds the introduction, the shared behavior (gate `401`, error
codes, cache policy), the access token cookie and the source files.

Served by `AuthController` (`auth/auth.controller.ts`).

## `POST /auth/recover.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `PasswordResetService#recover`) |
| Auth | `@Public()` |
| Request body | `RecoverDto` — `{ email: string }` |
| Success response | `{ sent: true }` |
| HTTP status | `200`, always |

`approved` / `pending` user: a single-use reset token is minted and the
`password-recovery.requested` event fires. Unknown email or `denied` user: no token, no event,
the same log line and the same response. Response time is not equalised (see
`docs/agents/architecture/security.md`).

## `POST /auth/reset-password.json`

| Property | Value |
| --- | --- |
| Controller | `AuthController` (delegates to `AuthService#resetPassword`) |
| Auth | `@Public()` |
| Request body | `ResetPasswordDto` — `{ token: string, password: string }` |
| Success response | `{ reset: true }` |
| HTTP status | `200`; `400 Invalid or expired token` on any rejection |

Unknown, used or expired token → `400`. A valid token of a `denied` (or missing) user → the same
`400`, checked **before** hashing the new password, and the token is not consumed. Otherwise the
password is changed, the token marked used, and every active refresh token of the user revoked
with `password_reset`; a `pending` user stays `pending`.
