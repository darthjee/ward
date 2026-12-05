# Routes — Auth → Account

[Routes — Auth](../auth.md) holds the introduction, the shared behavior (gate `401`, error
codes, cache policy), the access token cookie and the source files.

Served by `AuthController` (`auth/auth.controller.ts`); both routes are authenticated.

## `GET /auth/account.json`

Authenticated (default `JwtGuard`). Returns the caller's own profile only:
`{ "username", "email", "locale" }` where `locale` is `string | null` (`null` = browser default).
No `id`, `isAdmin`, `status` or `passwordDigest`. Cache class `never` (`X-Skip-Cache: true`).

## `PATCH /auth/account.json`

Body: `{ currentPassword?, username?, email?, newPassword?, locale? }`; answers
`{ username, email, locale }`.

- No field among `username`, `email`, `newPassword`, `locale` present: the usual "no field" `400`.
- `locale` must be `null` or exactly one of `USER_LOCALES` (`auth/user-locale.ts`: `en-US`,
  `en-GB`, `pt-BR`, `pt-PT`, `es-ES`, `fr-FR`, `de-DE`, case-sensitive); anything else is
  `422 INVALID_LOCALE`. This runs before the password check and is not a lockout failure.
- Any of `username`, `email`, `newPassword` present: `currentPassword` is required, and the
  lockout guard applies, as before. `locale` sent alongside is saved in the same update.
- **Only** `locale` present: no `currentPassword` needed (an extra one is ignored, not
  verified); the lockout guard is neither checked nor updated.
- `POST /admin/users/:id/edit.json` does not accept `locale`.
