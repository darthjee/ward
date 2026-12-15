# Organizations — Owner context

Part of [Organizations](../organizations.md) in the [Auth module](../../auth.md).

## Active context

- The active context lives **in the URL**:
  - **Personal** — the current user's own data: backend `/<module>/...` (for example
    `/bank/accounts.json`), UI `#/<module>/...`;
  - **an organization** — backend `/orgs/:orgId/<module>/...`, UI `#/orgs/:orgId/<module>/...`.

  The proxy adds the external `/api` prefix to backend paths.
- Being in the URL, the context lets several tabs work on different contexts at once.
- The UI's context switcher lists Personal, each of the user's organizations and **Create
  organization**. With zero organizations it shows only Personal and Create organization.
- When no context is in the URL (for example right after login), the UI uses the last used
  context remembered in the browser, otherwise Personal. The frontend mechanics are in
  [Frontend → Owner context](../../../architecture/frontend/owner-context.md).

## Owner-context mechanism

The owner of every request to a user-or-organization-owned route is resolved in one place, so
the check cannot be forgotten per route.

- **`OwnerContextGuard`** (`backend/src/core/owner/owner-context.guard.ts`) is a global `APP_GUARD`,
  registered after `JwtGuard`. It does nothing on routes without the `@OwnerScoped()` metadata.
  On owner-scoped routes:
  - **personal prefix** (no `:orgId`) → the owner is the JWT user, never the URL or body;
  - **organization prefix** → `:orgId` is parsed strictly by `parseOrgId()` (a raw string, so
    `1e3` never becomes `1000`) and the membership is checked on **every** request, with no
    caching and no admin bypass. Every failure (missing user, malformed or unknown id,
    non-member) throws the same uniform 404.

  The result is stored as `request.ownerContext`. **Only then** does the guard read the route's
  `@MinOrgRole` (see below) and throw the uniform 403 when the role is too low, so a 403 is
  never reached by a non-member.
- **`ORGANIZATION_MEMBERSHIP_LOOKUP`** (`core/owner/organization-membership-lookup.ts`) is the port
  the guard depends on, so `core/` never imports `auth/` (the same pattern as `SESSION_LOOKUP`).
  Its single method, `findRole(userId, orgId)`, returns the member's `OrgRole` or `null` (not a
  member, or no such organization) with one lookup on the unique `(organization_id, user_id)`
  index. `AuthModule` provides it with `OrganizationService` (`useExisting`), which also exports
  `findMembership(userId, orgId)`. Other modules read memberships only through these, never by
  querying the tables.
- **`OrgRole`** (`core/owner/org-role.ts`) defines the roles, `hasMinRole(role, min)` and
  `orgRoleForbidden()` (the uniform 403). It lives in `core/` so `core` never imports `auth`;
  `auth`'s `MembershipRole` re-exports it.
- **`@MinOrgRole(role)`** (`core/owner/min-org-role.decorator.ts`, on a method or a class) declares a
  route's minimum role. `OwnerContextGuard` reads it (handler first, then class) and throws the
  403 when `!hasMinRole(ownerRole(ctx), min)`. The role is re-read from the DB on every request,
  with no caching and no `is_admin` bypass.
- **Coverage spec** — `tests/core/owner/min-org-role.coverage.spec.ts` is **closed by default**:
  every owner-scoped route that is not `GET` / `HEAD` must declare `@MinOrgRole` with a valid
  `OrgRole`, with no exemptions list. Discovery must find at least one such route and every
  known controller, and a fixture controller proves the check fails. The route discovery is
  shared with `cache-policy.coverage.spec.ts` (`tests/core/support/route-discovery.ts`).
- **Record-dependent check** — editing a **payment-generated transaction** (one referenced by a
  bill payment as its payment, withdrawal or charge transaction) needs `admin`, which a route
  decorator cannot express. `TransactionService#update` asks
  `PaymentGeneratedQuery.isPaymentGenerated(owner, id)` (`bank/transactions/payment-generated.query.ts`, one
  owner-filtered `EXISTS` over `bank_bill_payments`) once for every role, returns it as
  `payment_generated`, and `#assertMayEdit` throws the uniform 403 below `admin` when it is
  `true`. It fails closed for any role below `admin`. The ledger rows carry the same flag,
  computed in the ledger SQL (see [Bank routes](../../../backend/routes/bank.md)). Delete needs `admin` anyway, so it is not checked
  there.
- **`@OwnerScopedController(path)`** (`core/owner/owner-scoped.decorator.ts`) mounts a controller
  under both `<path>` and `orgs/:orgId/<path>`, adds `@OwnerScoped()` and sets the cache class
  to `user-scoped`, so mounting, scoping and cache class cannot be separated. A route may narrow
  the class to `never` but never to `public`.
- **`@CurrentOwner()`** (`core/owner/current-owner.decorator.ts`) gives handlers the resolved
  `OwnerContext` (`{ kind: 'user', userId }` or `{ kind: 'organization', organizationId, role }`).
  Services receive only this context, never a raw id. **`ownerRole(ctx)`** returns the
  organization role, or `owner` for the personal context.
- **`ownerWhere(scope)`** / **`ownerSqlWhere(scope, alias)`** (`core/owner/owner-context.ts`) build the
  owner filter for TypeORM `where` objects and for raw SQL, so every query is filtered by
  owner. They take an **`OwnerScope`**: the same union without `role`, also used for owners
  derived from a record.
- Handlers take bodies **only** through **`@StrictBody()`** (`core/validation/strict-validation.pipe.ts`),
  so unknown fields, owner fields included, answer 400. A coverage spec fails on a plain
  `@Body()` and on a `public` owner-scoped route.
