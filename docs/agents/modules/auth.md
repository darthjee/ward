# Module — Auth

Ward's first backend module, and its only **always-on** module (imported directly into
`AppModule` — see `docs/agents/architecture/modular-pattern.md`'s classification). Owns
Ward's lightweight per-user login (username/password — see
`docs/agents/product.md`). Ported from the pre-migration Express `Authenticator`/`Registrar`/
`UserSerializer` (`backend/lib/accounts/`, `backend/lib/serializers/`, now removed).

## Parts

| Part | Concern |
|---|---|
| [Routes](auth/routes.md) | The `/auth/*.json` route table, admin tool routes (`AdminController`), organization routes (`OrganizationController`), cache classes |
| [Entities](auth/entities.md) | The `auth_` tables and their columns |
| [JWT/refresh-token flow](auth/jwt-refresh.md) | Access-token cookie, refresh-token rotation, the session-lookup gate |
| [Device-authorization flow](auth/device-authorization.md) | Entity, routes, status machine, poll-token contract, enumeration safety, hardening limits |
| [Admin authorization and events](auth/admin-and-events.md) | The `isAdmin` claim and provisioning, `user.registered`, `password-recovery.requested` |
| [User approval](auth/user-approval.md) | Optional admin approval of registrations and the account statuses |
| [Organizations](auth/organizations.md) | Organizations, memberships and the owner-context guard used by user-or-organization-owned modules such as `bank` |

## CSRF protection

Every mutating route in [Routes](auth/routes.md) (`POST`/`PATCH`/`DELETE`), `@Public()` or not,
is covered by the
global `OriginGuard` (`core/auth/origin.guard.ts`), which runs before `JwtGuard` and rejects
cross-site requests with `403` based on `Sec-Fetch-Site`/`Origin`. Together with the
`SameSite=Strict` `access_token` cookie, this also blocks login CSRF on the unauthenticated
routes (`login.json`, `register.json`, `recover.json`, `reset-password.json`, `refresh.json`,
`status.json`, the device-authorization `create`/`poll`). See
[`docs/agents/architecture/security.md`](../architecture/security.md#csrf) for the full decision
table, the accepted residual risks and the rules future changes must keep.

## Testing

The user-approval and session-gate behavior is covered by `tests/auth/session.service.spec.ts`,
`tests/auth/session-status.service.spec.ts`, `tests/auth/user-approval.config.spec.ts`,
`tests/auth/auth.controller.session-gate.e2e-spec.ts`,
`tests/auth/auth.controller.user-status.e2e-spec.ts` and
`tests/auth/admin/admin.controller.review.e2e-spec.ts`. E2e specs replace the real `SESSION_LOOKUP`
with `tests/auth/support/in-memory-session-lookup.ts` (`InMemorySessionLookup`), backed by the
in-memory repositories.

- `tests/auth/auth.service.login-register.spec.ts`, `auth.service.refresh-logout.spec.ts` and
  `auth.service.recovery.spec.ts` — unit specs, mocked repositories, port of the old
  `Authenticator_spec.js`/`Registrar_spec.js` coverage plus the JWT/refresh/logout behavior
  (login/register/`assertAvailableForUpdate`, refresh/logout, and recover/resetPassword
  respectively). They share `tests/auth/support/auth-service-setup.ts` (`setupAuthService`,
  with a `requireApproval` option), which builds the service over fresh doubles.
- `tests/auth/auth.controller.e2e-spec.ts` — e2e specs via `supertest` against a real
  `INestApplication` with in-memory fake repositories (see `architecture/backend.md`'s Testing
  section): login flow, refresh-token rotation (including replay/expiry rejection), logout, and
  the global `JwtGuard` (public routes, missing/invalid/valid access token) against two
  throwaway controllers defined in the spec itself.
- `tests/auth/admin/admin.service.spec.ts` — unit specs, mocked repositories: `searchUsers`
  with/without a query, `generateRecoveryLink`/`sendRecoveryEmail` user-found/not-found paths,
  and the mail `sent`/`skipped`/throwing outcomes for `sendRecoveryEmail`.
- `tests/auth/support/in-memory-repo.ts` — the single shared in-memory fake TypeORM repository
  (`createInMemoryRepo`/`matchesCondition`), re-exported by
  `tests/auth/auth.controller.e2e-test-support.ts` and
  `tests/auth/authorization-request.controller.e2e-test-support.ts`.
- `tests/auth/admin/admin.controller.e2e-spec.ts` — e2e specs, built via the shared `buildTestApp({
  adminGuard: true, registerDefaultUser: false })` from `auth.controller.e2e-test-support.ts`,
  plus the global `JwtGuard`/`AdminGuard` pair registered as `APP_GUARD`s: unauthenticated (`401`)
  and authenticated-non-admin (`403`) rejection on all three routes, an admin caller's documented
  response shapes, `404` for an unknown user id, and `X-Skip-Cache: true` on every response.
