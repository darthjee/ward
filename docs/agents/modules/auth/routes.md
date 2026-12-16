# Auth — Routes

The module's HTTP routes, admin tool and organization routes included. Part of the [Auth module](../auth.md).

## Routes

See [Auth routes](../../backend/routes/auth.md) for the full per-endpoint reference (request/response
detail, HTTP status, source files).

All routes are `@Public()` (exempt from the global `JwtGuard`) and end in `.json`, per Tent's
routing convention (`docs/agents/architecture/backend.md`):

| Route | Body | Response |
|---|---|---|
| `POST /auth/login.json` | `{ username, password }` | `{ user, refreshToken }` + `access_token` cookie |
| `POST /auth/register.json` | `{ username, email, password }` | `{ user, refreshToken }` + `access_token` cookie |
| `POST /auth/refresh.json` | `{ refreshToken }` | `{ user, refreshToken }` + `access_token` cookie |
| `DELETE /auth/logoff.json` | `{ refreshToken }` | `204 No Content`, clears the `access_token` cookie |
| `POST /auth/status.json` | `{ refreshToken }` | `{ loggedIn, isAdmin }`, plus `userId` when logged in and `status: "pending"` for a pending user |

`user` is always `{ id, username, email, isAdmin }` — `passwordDigest` and the account `status`
are never serialized. `isAdmin` is the only way the frontend can learn whether the logged-in
user is an admin, since the `access_token` cookie is `httpOnly`. `/auth/status.json`
(`SessionStatusService`) resolves `isAdmin` from the token row's user when `loggedIn` is `true`,
and it is always `false` when `loggedIn` is `false`. The logged-in answer also carries `userId`
(the token row's user id), which the frontend uses to key the per-user remembered owner context;
no other answer carries it.

Login, register, status, refresh, recover/reset and the device-authorization poll answer
differently for `pending` and `denied` users (for example `403 USER_DENIED` on a denied user's
correct-password login, or `{ loggedIn: false, isAdmin: false, status: "pending" }` from
`status.json`) — see [User approval](user-approval.md#what-each-endpoint-does-per-status)
and [Auth routes](../../backend/routes/auth.md).

### Admin tool routes (`AdminController`, `/admin` prefix)

Every route below requires the default `JwtGuard` behavior (no `@Public()`) plus `@AdminOnly()`
(applied once at the controller level) — see [Admin authorization](admin-and-events.md#admin-authorization) for what that enforces.
All six are `@CachePolicy(CacheClass.Never)` (controller level), so they send
`X-Skip-Cache: true` and `Cache-Control: no-store`, for the same cross-caller-caching reason as
the routes above. See [Admin routes](../../backend/routes/admin.md) for the full per-endpoint
reference.

| Route | Body | Response |
|---|---|---|
| `POST /admin/users/search.json` | `{ q?, status? }` | `{ users: [adminUser], currentUserId }` |
| `POST /admin/users/:id/edit.json` | `{ username?, email?, newPassword? }` | `{ user: adminUser }` |
| `POST /admin/users/:id/approve.json` | — | `{ user: adminUser }` |
| `POST /admin/users/:id/deny.json` | — | `{ user: adminUser }` |
| `POST /admin/users/:id/recovery-link.json` | — | `{ resetUrl }` |
| `POST /admin/users/:id/send-recovery-email.json` | — | `{ sent }` |

`adminUser` is `{ id, username, email, isAdmin, createdAt, status }`, built by
`AdminController`'s own serializer (never the shared auth `user` payload, which has no
`status`).

`search.json` matches `q` case-insensitively against `username`/`email` (TypeORM `ILike` on
both, `where: [...]`) and, when `status` is given (`pending`/`approved`/`denied`, validated by
`SearchUsersDto`), ANDs it with each branch; with neither, it returns every account,
unpaginated. `currentUserId` is the caller's own id, so the admin page can hide deny on the
admin's own row. `approve.json` moves a `pending` user to `approved` (`422 USER_NOT_PENDING`
otherwise); `deny.json` moves any user but the caller to `denied` (`422 CANNOT_DENY_SELF` on
the caller's own id) and revokes every active refresh token of that user with `admin_denied` —
see [User approval](user-approval.md). The recovery-link and send-recovery-email
routes both mint a fresh `PasswordResetToken` via `PasswordResetService#issueToken` (shared with
self-service `recover()`) for the given `:id`, never invalidating that user's other outstanding
tokens, and `404`s when `:id` doesn't match an account. `send-recovery-email.json` additionally
calls `MailService.sendEmailTemplate(...)` directly and synchronously (not the fire-and-forget
`password-recovery.requested` event self-service uses), so the admin gets a real
`sent: true`/`false` result instead of a always-`true` response — `sent: false` covers both a
disabled mail transport and a thrown send error, never a `500`.

Every `AuthController` route is `@CachePolicy(CacheClass.Never)` (controller level), so they send
`X-Skip-Cache: true` and `Cache-Control: no-store` on the response. Tent's cache key ignores the
HTTP method, and anonymous requests share the plain query-string key — since
these POST routes carry no query string, an uncapped response could otherwise be cached after
the first login/register/refresh and served verbatim (credentials/session token included) to a
different caller. See [API Caching](../../architecture/caching.md) for the general strategy.

### Organization routes (`OrganizationController`)

JWT-protected (no `@Public()`), served by `auth/organizations/organization.controller.ts` and delegating to
`OrganizationService`. Bodies come only through `@StrictBody()` and accept only `name`. Every
miss (unknown, malformed or non-member `:orgId`, a non-member global admin included) answers
the uniform 404. See [Organizations](organizations.md) for the rules and
[Auth routes](../../backend/routes/auth/organizations.md) for the per-endpoint detail.

| Route | Body | Response | Cache class |
|---|---|---|---|
| `GET /orgs.json` | — | the caller's organizations, ordered by id | `user-scoped` |
| `POST /orgs.json` | `{ name }` | the created organization; the caller is its `owner` | `never` |
| `GET /orgs/:orgId.json` | — | the organization; 404 unless the caller is a member | `user-scoped` |
| `PATCH /orgs/:orgId.json` | `{ name }` | the renamed organization (`admin` or `owner`) | `never` |

Each organization is `{ id, name, role, created_at, updated_at }`, `role` being the caller's.
