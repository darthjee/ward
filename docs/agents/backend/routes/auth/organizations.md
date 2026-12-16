# Routes — Auth → Organizations

[Routes — Auth](../auth.md) holds the introduction, the shared behavior (gate `401`, error
codes, cache policy), the access token cookie and the source files.

Served by `OrganizationController`, delegating to `OrganizationService`
(`auth/organizations/organization.service.ts`); the rules are in
[Organizations](../../../modules/auth/organizations.md). Shared behavior:

- **JWT-protected** (no `@Public()`), so the [gate `401`](../auth.md#gate-401) applies.
- **Bodies** come only through `@StrictBody()` (`OrganizationNameDto`): `name` only, required;
  any other field (`role`, `organizationId`, …) → `400 VALIDATION_FAILED`. The name is trimmed,
  then must be non-empty, at most 255 code points and free of control characters.
- **`:orgId`** is taken as a raw string and parsed by `parseOrgId()` (`core/validation/parse-org-id.ts`).
  An unknown, malformed or non-member id, a non-member global admin included, answers the
  uniform `404` (`{ error: { code: 'NOT_FOUND', message: 'Not Found' }, statusCode: 404,
  timestamp }`).
- **Roles** — both `GET`s are open to every member and `POST /orgs.json` has no role gate (the
  caller becomes `owner`). Renaming needs `admin` or `owner`; a member with a lower role answers
  the uniform `403` (`{ error: { code: 'FORBIDDEN', message: 'Forbidden' }, statusCode: 403,
  timestamp }`), only after the membership check. See
  [Organizations → Roles](../../../modules/auth/organizations.md#roles).
- **Response** — each organization is `{ id, name, role, created_at, updated_at }`, `role`
  being the caller's role in it. Never member lists or other users' ids.
- **Cache class** — `never` at controller level, narrowed to `user-scoped` on the two `GET`s;
  every route sends `X-Skip-Cache: true`. Names are never logged.

## `GET /orgs.json`

| Property | Value |
| --- | --- |
| Controller | `OrganizationController` |
| Auth | JWT |
| Request body | — |
| Success response | Array of organizations the caller belongs to, ordered by id (empty for zero organizations) |
| HTTP status | `200` |
| Cache class | `user-scoped` |

## `POST /orgs.json`

| Property | Value |
| --- | --- |
| Controller | `OrganizationController` |
| Auth | JWT |
| Request body | `OrganizationNameDto` — `{ name: string }` |
| Success response | The created organization, with `role: "owner"` |
| HTTP status | `201` |
| Errors | `400 VALIDATION_FAILED` |
| Cache class | `never` |

Creates the organization and the caller's `owner` membership in one DB transaction. The role is
never taken from input.

## `GET /orgs/:orgId.json`

| Property | Value |
| --- | --- |
| Controller | `OrganizationController` |
| Auth | JWT |
| Request body | — |
| Success response | The organization, with the caller's role |
| HTTP status | `200` |
| Errors | `404` (unknown, malformed, non-member) |
| Cache class | `user-scoped` |

## `PATCH /orgs/:orgId.json`

| Property | Value |
| --- | --- |
| Controller | `OrganizationController` |
| Auth | JWT, `admin` or `owner` |
| Request body | `OrganizationNameDto` — `{ name: string }` |
| Success response | The renamed organization, with the caller's role |
| HTTP status | `200` |
| Errors | `400 VALIDATION_FAILED`; `404`; `403 FORBIDDEN` (role `user`) |
| Cache class | `never` |

The checks run in this order: `400` body, then `404` membership, then `403` role. The role check
is in `OrganizationService.rename` (`hasMinRole(membership.role, ADMIN)`), not `@MinOrgRole`,
because the route is not owner-scoped. The body is validated before `:orgId` and membership, so an invalid body answers `400` even for
an unknown or foreign organization. The `400` depends only on the body, so it cannot be used to
enumerate organizations. Concurrent renames: last write wins.
