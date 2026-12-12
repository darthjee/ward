# Auth — Entities

The module's tables and their columns. Part of the [Auth module](../auth.md).

## Entities (`auth_` table prefix)

- `auth_users` (`entities/user.entity.ts`) — `id`, `username` (unique), `email` (unique),
  `passwordDigest`, `isAdmin` (boolean, default `false`), `status` (`UserStatus`: `pending` /
  `approved` / `denied`, `varchar(16) NOT NULL` with **no default**, so every write path sets it
  explicitly; existing rows were backfilled to `approved` by
  `20261019120014-auth-add-users-status.ts` — see [User approval](user-approval.md)),
  `locale` (nullable `varchar(16)`, the display locale from `USER_LOCALES`; `NULL` = browser
  default; set only through `PATCH /auth/account.json`, see [Auth routes](../../backend/routes/auth.md)),
  `createdAt`, `updatedAt`.
- `auth_refresh_tokens` (`entities/refresh-token.entity.ts`) — `id`, `tokenHash` (SHA-256 of the
  token, unique — the plaintext value is returned to the client once and never stored),
  `userId` (logical FK), `issuedAt`, `expiresAt`, `revokedAt`, `revokedReason`, `sessionUuid`
  (indexed, `idx_auth_refresh_tokens_session_uuid`) and `startedAt`. A **session** is one chain
  of rotated refresh tokens sharing the same `sessionUuid`/`startedAt`; see
  [JWT/refresh-token flow](jwt-refresh.md). `revokedAt` and `revokedReason` are always set together;
  `RevokedReason` is exported next to the entity:

  | Reason | Written by |
  |---|---|
  | `rotated` | `refresh.json`, on the presented token |
  | `logout` | `DELETE /auth/logoff.json`, on every active token of the presented token's session |
  | `password_reset` | `reset-password.json`, on every active token of the user |
  | `replay_detected` | Replay detection in `refresh.json`, on every active token of the user |
  | `admin_denied` | `POST /admin/users/:id/deny.json` (every active token of the user), and the `refresh.json` / `status.json` re-checks of a denied user (the presented token) |

  Bulk revokes only touch active rows (`revoked_at IS NULL`), so already-revoked rows keep their
  original reason as replay evidence.

  The former `auth_sessions` table (written on every issuance, never read) was dropped by
  `20261018120013-auth-drop-sessions.ts`; the refresh-token chain replaces it.
- `auth_authorization_requests` (`entities/authorization-request.entity.ts`) — see
  [Device-authorization flow](device-authorization.md) for the full contract.
- `auth_organizations` (`entities/organization.entity.ts`) — `id`, `name`, timestamps. See
  [Organizations](organizations.md#entities).
- `auth_organization_memberships` (`entities/organization-membership.entity.ts`) —
  `organization_id`, `user_id` (real FKs, `ON DELETE RESTRICT`), `role`, timestamps; unique
  `(organization_id, user_id)`. See [Organizations](organizations.md#entities).

A dev/manual-testing demo user (`demo`/`ward-demo`) is seeded by
`database/migrations/20260824120004-auth-seed-demo-user.ts`, gated on `process.env.STAGE !==
'production'` so it can never be created if `yarn migration:run` is ever pointed at a production
database. The password comes from `WARD_DEMO_PASSWORD` (see
`docs/agents/environment-variables.md`), set to `ward-demo` in `.env.dev.sample` — if that
var is unset the migration falls back to `ward-demo-placeholder`, which is **not** a working
login for the documented demo credentials, it only exists so the real password never lives in
source. A follow-on dev-only migration
(`database/migrations/20260903120007-auth-promote-demo-user-admin.ts`), also gated on
`process.env.STAGE === 'production'`, promotes the seeded `demo` user to admin so admin-only
tooling stays exercisable out of the box locally — it has to be a separate, later migration
rather than an edit to the seed migration's `INSERT`, since the seed migration runs before
`is_admin` exists on a fresh database.
