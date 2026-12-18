# Routes — Auth

Authentication and session management routes, served by two controllers under the `/auth`
prefix: `AuthController` (`auth/auth.controller.ts`, the classic routes below — login,
register, refresh, logoff, status, recover, reset-password — all `@Public()`, since they exist to
establish, renew or check credentials and must be reachable without an already-valid access
token; plus the authenticated `GET /auth/account.json` and `PATCH /auth/account.json`) and
`AuthorizationRequestController` (`auth/device-authorization/authorization-request.controller.ts`, the five
device-authorization routes below — `create`/`poll` are `@Public()` for the same reason,
`mine`/`authorize`/`deny` require the default `JwtGuard`). The organization routes
(`/orgs.json`, `/orgs/:orgId.json`) are served by a third controller with no prefix,
`OrganizationController` (`auth/organizations/organization.controller.ts`), described in
[Organization routes](auth/organizations.md).

Business logic lives in `AuthService` (`auth/auth.service.ts`) for the classic routes
(`status.json` in `SessionStatusService`, recover/reset in `PasswordResetService`), and
`AuthorizationRequestService` (`auth/device-authorization/authorization-request.service.ts`) for the five
device-authorization routes; both controllers are thin delegation layers.

## Parts

| Part | Endpoints |
| --- | --- |
| [Sessions](auth/sessions.md) | `POST /auth/login.json`, `POST /auth/register.json`, `POST /auth/refresh.json`, `DELETE /auth/logoff.json`, `POST /auth/status.json` |
| [Password recovery](auth/password-recovery.md) | `POST /auth/recover.json`, `POST /auth/reset-password.json` |
| [Device authorization](auth/device-authorization.md) | `POST /auth/authorization-requests.json`, `POST /auth/authorization-requests/:uuid/poll.json`, `POST /auth/authorization-requests/mine.json`, `POST /auth/authorization-requests/:uuid/authorize.json`, `POST /auth/authorization-requests/:uuid/deny.json` |
| [Account](auth/account.md) | `GET /auth/account.json`, `PATCH /auth/account.json` |
| [Organizations](auth/organizations.md) | `GET /orgs.json`, `POST /orgs.json`, `GET /orgs/:orgId.json`, `PATCH /orgs/:orgId.json` |

## Shared behavior

### Gate `401`

Every non-`@Public()` route (`account.json`, `mine.json`, `authorize.json`, `deny.json`) goes
through `JwtGuard`'s session-lookup gate. Every gate rejection — bad signature, expired token,
malformed claims, token without `sid`, revoked or expired session, session of another user, or a
`pending` / `denied` user — answers the **same** body, byte-for-byte apart from `timestamp`:

```json
{
  "error": { "code": "UNAUTHORIZED", "message": "Invalid or expired access token" },
  "statusCode": 401,
  "timestamp": "<ISO 8601>"
}
```

A missing `access_token` cookie answers `401 Missing access token`; a DB error during the lookup
stays a `500` (`INTERNAL_ERROR`).

### Error codes

User-approval error codes (`core/http/error-codes.ts`), each message exported as a constant next to
its throw site:

| Code | HTTP | Message | Thrown by |
| --- | --- | --- | --- |
| `USER_DENIED` | `403` | `This account has been denied access` | `login.json`, correct password on a `denied` user |
| `USER_NOT_PENDING` | `422` | `Only pending users can be approved` | `POST /admin/users/:id/approve.json` (see [Admin routes](admin.md)) |
| `INVALID_LOCALE` | `422` | `Unsupported display locale` | `PATCH /auth/account.json` with a non-allowlisted `locale` |
| `CANNOT_DENY_SELF` | `422` | `You cannot deny your own account` | `POST /admin/users/:id/deny.json` (see [Admin routes](admin.md)) |

### Cache policy

All the routes above are
declared `@CachePolicy(CacheClass.Never)` at controller level, so they send
`X-Skip-Cache: true` and `Cache-Control: no-store` on the response. Tent's
`default_proxy` rule caches any 2xx `*.json` response keyed only by query
string, regardless of HTTP method — since these POST routes carry no
query string, an uncapped response could otherwise be cached after the
first login/register/refresh/authorization-request call and served verbatim (credentials
included) to a different caller.

See [API Caching](../../architecture/caching.md) for the general strategy.

## Access token cookie

The winning `POST /auth/authorization-requests/:uuid/poll.json` response sets this cookie the
same way login/register/refresh do — both paths go through the shared `respondWithSession`
helper (`auth/auth-response.ts`), so the two response bodies/cookies cannot drift apart. It is
set with:

- `httpOnly: true` — not accessible via JavaScript
- `secure: true` — only sent over HTTPS
- `sameSite: 'strict'` — not sent on cross-site requests
- `maxAge`: `WARD_ACCESS_TOKEN_TTL_MS` (default 15 minutes when unset — matches JWT expiry;
  see `docs/agents/environment-variables.md`)

The token is never returned in the response body — only the `refreshToken`
is, as it must be stored client-side to call `/auth/refresh.json` and
`/auth/logoff.json`.

## Source files

| File | Role |
| --- | --- |
| `auth/auth.controller.ts` | Route definitions, cookie/header setup |
| `auth/auth.service.ts` | Business logic (login, register, refresh, logout, reset delegation) |
| `auth/sessions/session-status.service.ts` | `status.json` answer |
| `auth/password-recovery/password-reset.service.ts` | Recover / reset-password business logic |
| `auth/user-approval.config.ts` | `WARD_USER_APPROVAL_REQUIRED` → registration status |
| `auth/dto/login.dto.ts` | `LoginDto` validation |
| `auth/dto/register.dto.ts` | `RegisterDto` validation |
| `auth/dto/refresh-token.dto.ts` | `RefreshTokenDto` validation |
| `auth/device-authorization/authorization-request.controller.ts` | Device-authorization route definitions, cookie/header setup |
| `auth/device-authorization/authorization-request.service.ts` | Device-authorization business logic (create, poll, listOpenForUser, authorize, deny) |
| `auth/device-authorization/authorization-request-abuse-guard.service.ts` | Rate-limit/cap/cool-off hardening logic |
| `auth/entities/authorization-request.entity.ts` | `AuthorizationRequest` entity (`auth_authorization_requests`) |
| `auth/device-authorization/dto/create-authorization-request.dto.ts` | `CreateAuthorizationRequestDto` validation |
| `auth/device-authorization/dto/poll-authorization-request.dto.ts` | `PollAuthorizationRequestDto` validation |
| `auth/device-authorization/dto/authorize-authorization-request.dto.ts` | `AuthorizeAuthorizationRequestDto` validation |
| `auth/organizations/organization.controller.ts` | Organization route definitions |
| `auth/organizations/organization.service.ts` | Organizations and memberships; implements `ORGANIZATION_MEMBERSHIP_LOOKUP` |
| `auth/organizations/organization-response.ts` | Organization serializer |
| `auth/organizations/dto/organization-name.dto.ts` | `OrganizationNameDto` validation |
| `auth/entities/organization.entity.ts` | `Organization` entity (`auth_organizations`) |
| `auth/entities/organization-membership.entity.ts` | `OrganizationMembership` entity (`auth_organization_memberships`) |
