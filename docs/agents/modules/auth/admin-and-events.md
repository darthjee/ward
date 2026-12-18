# Auth — Admin authorization and events

Admin-only access and the domain events the module fires. Part of the [Auth module](../auth.md).

## Admin authorization

Routes (or whole controllers) requiring an admin account are annotated `@AdminOnly()`
(`core/auth/admin-only.decorator.ts`), enforced by the global `AdminGuard` (`core/auth/admin.guard.ts`),
registered as an `APP_GUARD` right after `JwtGuard`. `AdminGuard` never re-verifies the JWT — it
just reads `isAdmin` off `request.user`, which `JwtGuard` builds from the session's **DB row**
on every request, so a demoted admin gets `403` on their next request, not after the
access-token TTL. Routes
without `@AdminOnly()` metadata are unaffected. An unauthenticated request already gets `401`
from `JwtGuard`; `@AdminOnly()` plus an authenticated non-admin gets `403` from `AdminGuard`.
`@AdminOnly()` and `@Public()` on the same route are contradictory — `@Public()` skips `JwtGuard`,
leaving `request.user` unset, which `AdminGuard` treats as forbidden.

`isAdmin` is exposed on the `user` object returned by `login`/`register`/`refresh`, and on
`/auth/status.json`'s response — see [Routes](routes.md) — so the frontend can gate admin-only UI
(e.g. the user-lookup/recovery-link tool, `AdminController`) without decoding the `httpOnly`
access-token cookie itself.

**First admin**: there is no admin-provisioning endpoint or CLI. Promote an account manually,
directly against the database:

```sql
UPDATE auth_users SET is_admin = true WHERE username = '<username>';
```

## `user.registered` event

`AuthService#register` fires `user.registered` (via `EventEmitter2`) with a
`UserRegisteredEvent { userId, username, email }` payload on every successful registration — see
`events/user-registered.event.ts`. No listener consumes it yet; it exists so a future module
(e.g. a welcome-email or onboarding module) can react without `AuthService` knowing it exists,
per the modular pattern's event-driven communication rule.

## `password-recovery.requested` event

`PasswordResetService#recover` fires `password-recovery.requested` (via `EventEmitter2`) with a
`PasswordRecoveryRequestedEvent { userId, token, resetUrl, email }` payload whenever a recovery
is requested for a known email — see `password-recovery/events/password-recovery-requested.event.ts`. It is
consumed in-module by `password-recovery/events/password-recovery-requested.listener.ts`, which renders the
`password-recovery` mail template and sends it through `MailService.sendEmailTemplate` (Mail
module, direct DI — `AuthModule` imports `MailModule`). Delivery is best-effort: the listener
swallows every send error (one `warn` line, `userId` only) and treats
a disabled-mail `{ status: 'skipped' }` as success, so a mail problem never affects the
already-responded `/auth/recover.json` request.
