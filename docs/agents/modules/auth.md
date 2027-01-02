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

## Exports for other modules

`AuthService.findReminderRecipient(userId)` returns `{ email }` for an approved user with an
email, else `null`. It is the only way Bank's
[reminder sweep](bank/bills.md#reminders) reads a recipient.

## My Account: Bill Reminders

The My Account page (`#/account/my-account`) has a separate **Bill Reminders** section
(`BillReminderSettings`) for Bank's [reminder preference](bank/bills.md#reminders):

- two separate checkboxes, **Email** and **In-app**, each saved independently of the other, and
  one lead-time select offering only `3`, `7` or `14` days, which applies to both;
- a single Save button, independent from the profile form (no current password needed), enabled
  when any of the three values differs from the ones the server returned;
- Personal only: no organization control or recipients, and `/orgs/:orgId` is never called;
- no recipient address, delivery status or promise of delivery.

The section reads "Choose how Ward tries to remind you once before an unpaid bill is due. Paid,
skipped and archived bills are not included." It has its own loading, error and success states:
controls are disabled while loading or saving, a failed save keeps the draft, and a failed load
leaves the controls disabled. There is no polling or retry. In-app reminders are read on the
[reminder inbox](bank/ui.md#reminder-inbox).

The server is the only source of the values; nothing is defaulted or stored in the browser. Routes:
[Routes — Bank → Bill reminders](../backend/routes/bank.md#bill-reminders).

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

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

## Tests

`backend/tests/auth/<concern>/` mirrors `backend/src/auth/<concern>/`, for `account`, `admin`,
`device-authorization`, `organizations`, `password-recovery` and `sessions`. The placement rule is
"mirror the source path", as in the [general convention](../contributing.md#backend-backend): a
spec goes to the folder of the unit under test, meaning the source file it is named after or, for
an e2e spec, the route it drives.

- **E2e specs and the root controller:** an e2e spec goes to the concern of the route it drives,
  even when its controller is the root `auth.controller.ts` (for example
  `sessions/auth.controller.refresh-logout.e2e-spec.ts`).
- **Per-source-file folders:** a source file with two or more specs has a folder named after it,
  such as `sessions/session.service/` or `auth.service/`, as in the
  [general convention](../contributing.md#backend-backend).
- **Root:** module-level and cross-concern specs stay at `backend/tests/auth/`.
- **Support code:** the shared e2e harness, fixtures and in-memory doubles live in
  `backend/tests/support/auth/`, never between the specs. It is not split by concern, and its
  files carry no `test-support` suffix.

The user-approval and session-gate behavior is covered by `tests/auth/sessions/session.service/session.service.spec.ts`,
`tests/auth/sessions/session-status.service.spec.ts`, `tests/auth/user-approval.config.spec.ts`,
`tests/auth/auth.controller/auth.controller.session-gate.e2e-spec.ts`,
`tests/auth/auth.controller/auth.controller.user-status.e2e-spec.ts` and
`tests/auth/admin/admin.controller/admin.controller.review.e2e-spec.ts`. E2e specs replace the real `SESSION_LOOKUP`
with `tests/support/auth/in-memory-session-lookup.ts` (`InMemorySessionLookup`), backed by the
in-memory repositories.

- `tests/auth/auth.service/auth.service.login-register.spec.ts`, `auth.service.refresh-logout.spec.ts` and
  `auth.service.recovery.spec.ts` — unit specs, mocked repositories, port of the old
  `Authenticator_spec.js`/`Registrar_spec.js` coverage plus the JWT/refresh/logout behavior
  (login/register/`assertAvailableForUpdate`, refresh/logout, and recover/resetPassword
  respectively). They live in `tests/auth/auth.service/`, the folder of the root `auth.service.ts`. They share
  `tests/support/auth/auth-service-setup.ts` (`setupAuthService`, with a `requireApproval`
  option), which builds the service over fresh doubles.
- `tests/auth/auth.controller/auth.controller.login.e2e-spec.ts` and
  `tests/auth/auth.controller/auth.controller.guard.e2e-spec.ts`
  — e2e specs via `supertest` against a real `INestApplication` with in-memory fake repositories
  (see `architecture/backend.md`'s Testing section): the login flow, and the global `JwtGuard`
  (public routes, missing/invalid/valid access token) against two throwaway controllers
  (`/public` and `/protected`) defined in `tests/support/auth/auth.controller.e2e.ts`.
- `tests/auth/sessions/auth.controller.refresh-logout*.e2e-spec.ts` — e2e specs for refresh-token
  rotation (including replay/expiry rejection) and logout.
- `tests/auth/sessions/session.service/session.service.integration-spec.ts` and
  `tests/auth/sessions/token-rotation.integration-spec.ts` — the two MySQL-backed integration
  specs (`yarn test:integration`), which use the shared harness in
  `tests/support/database/integration/`.
- `tests/auth/admin/admin.service/admin.service.spec.ts` — unit specs, mocked repositories: `searchUsers`
  with/without a query, `generateRecoveryLink`/`sendRecoveryEmail` user-found/not-found paths,
  and the mail `sent`/`skipped`/throwing outcomes for `sendRecoveryEmail`.
- `tests/support/auth/in-memory-repo.ts` — the single shared in-memory fake TypeORM repository
  (`createInMemoryRepo`/`matchesCondition`), re-exported by
  `tests/support/auth/auth.controller.e2e.ts` and
  `tests/support/auth/authorization-request.controller.e2e.ts`.
- `tests/auth/admin/admin.controller/admin.controller.e2e-spec.ts` — e2e specs, built via the shared `buildTestApp({
  adminGuard: true, registerDefaultUser: false })` from `tests/support/auth/auth.controller.e2e.ts`,
  plus the global `JwtGuard`/`AdminGuard` pair registered as `APP_GUARD`s: unauthenticated (`401`)
  and authenticated-non-admin (`403`) rejection on all three routes, an admin caller's documented
  response shapes, `404` for an unknown user id, and `X-Skip-Cache: true` on every response.
