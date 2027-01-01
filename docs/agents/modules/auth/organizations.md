# Auth — Organizations

Organizations let domain data belong to a group of users instead of one user. They are a
general concept that any module may reuse, so they live in the `auth` module next to `User`,
not in `bank`. Part of the [Auth module](../auth.md).

Related pages, not duplicated here:

- [Auth routes](../../backend/routes/auth/organizations.md) — per-endpoint behavior.
- [Frontend](../../architecture/frontend/owner-context.md) — context switcher,
  remembered context, router.
- [Bank module](../bank.md) — the first user-or-organization-owned module and its
  [ownership contract](../bank.md#bank-ownership-contract).

## Sub-docs

- [Owner context](organizations/owner-context.md) — the active context in the URL and the
  owner-context mechanism (`OwnerContextGuard`, `@OwnerScopedController()`,
  `@CurrentOwner()`, `ownerWhere()`).
- [Security](organizations/security.md) — security rules, the `data-access` checks for
  user-or-organization-owned modules, and edge cases.

## Summary

- Two entities: **`Organization`** and **`OrganizationMembership`**.
- Membership **roles** (`owner` / `admin` / `user`) are **enforced**: reads are open to every
  member, everyday writes need `user`, destructive and structural writes need `admin`, and the
  owner is the creator. The personal context counts as `owner`. See [Roles](#roles).
- Every organization has **exactly one owner**: its creator.
- Organizations are **optional**: registration creates none, and belonging to **zero
  organizations is the normal state**.
- The [**active context**](organizations/owner-context.md#active-context) (Personal or an
  organization) lives in the URL.
- Domain data is either **user-owned** or **user-or-organization-owned**, one kind per module.
  `bank` is the only user-or-organization-owned module today.

## Entities

Both tables belong to `auth` (`backend/src/auth/entities/organization*.entity.ts`, migration
`20261107120015-auth-create-organizations.ts`).

### `Organization` (`auth_organizations`)

| Column | Type | Notes |
|---|---|---|
| `id` | int PK | |
| `name` | varchar(255) | Required, trimmed, **not unique**, never logged |
| `created_at` / `updated_at` | timestamps | |

There is no owner column: ownership lives only in the membership role.

### `OrganizationMembership` (`auth_organization_memberships`)

| Column | Type | Notes |
|---|---|---|
| `id` | int PK | |
| `organization_id` | int, FK → `auth_organizations` | `ON DELETE RESTRICT` |
| `user_id` | int, FK → `auth_users` | `ON DELETE RESTRICT`; indexed |
| `role` | varchar(16): `owner` / `admin` / `user` | Enforced per action (see [Roles](#roles)) |
| `created_at` / `updated_at` | timestamps | |

- Unique index `(organization_id, user_id)`; it also serves the membership lookup.
- The FKs are **real**: both tables and `auth_users` belong to `auth`. The owner references of
  user-or-organization-owned modules cross modules, so they are **logical** instead (see
  [Data ownership](#data-ownership)).

## Roles

`OrganizationMembership.role` is set when the membership is written (the creator gets `owner`)
and **enforced on every request**. The roles are ranked `user` < `admin` < `owner`
(`backend/src/core/owner/org-role.ts`); a role allows everything a lower role allows.

| Role | May |
|---|---|
| `user` | read everything in the organization, and do **everyday writes**: create and edit transactions, bills and provider bills, pay or skip occurrences, mark accountant rows as sent / unsent |
| `admin` | everything `user` may, plus **destructive and structural writes**: every delete (including undoing a payment), the account structure (create, edit, archive, unarchive, delete accounts), editing a payment-generated transaction, and renaming the organization |
| `owner` | everything `admin` may. The owner is the organization's creator |

- **Reads are open to every member**: every `GET` needs only membership.
- The per-route matrix is in [Bank routes → Minimum role](../../backend/routes/bank.md#minimum-role);
  the rename rule is in [Auth routes](../../backend/routes/auth/organizations.md#patch-orgsorgidjson).
- **The personal context counts as `owner`**: the JWT user may do everything on their own data.
- **No action is owner-only today.** The owner-only actions arrive with the deferred epics.
- **Target member-management rules**, for [#82](https://github.com/darthjee/ward/issues/82) and
  [#83](https://github.com/darthjee/ward/issues/83) (not built): an `admin` manages only `user`
  members; the `owner` manages admins, transfers ownership and closes the organization.
- Organization roles are **distinct from Ward's global admin role** (`User.isAdmin` /
  `@AdminOnly()`). The global `is_admin` grants **no** organization access: a Ward admin who is
  not a member gets the same 404 as anyone else. Being an organization `owner` grants nothing
  outside that organization.
- Every check is made against the user's membership in the **active organization**; there is no
  cross-organization access.
- **Personal data is owner-only**: never visible to organization members (even of an
  organization the owner belongs to) nor to the global `is_admin`.

## Membership and ownership

- An organization has **exactly one owner** at all times. This is not a DB constraint: it holds
  because `OrganizationService#create` is the only code that writes memberships, and it always
  writes one `owner` row in the same DB transaction as the organization.
- The only organization-level actions are **create** (any approved user) and **rename**
  (`admin` or `owner`). There is no leave, transfer-ownership or close action.
- Registration touches only `auth_users`: no organization and no membership are created. Users
  create organizations from the **Create organization** entry of the context
  switcher, through `POST /orgs.json`.
- With no way to join, every organization has exactly one member: its owner.
- **Target behaviour**, for the deferred epics:
  - any member except the owner may leave;
  - the owner cannot leave without first transferring ownership (the target becomes `owner`,
    the previous owner becomes `user`) or closing the organization;
  - transfer and close are owner-only.

  Joining, listing members, leaving and transferring are the *Joining organizations* epic
  ([#82](https://github.com/darthjee/ward/issues/82)); closing, and what happens to the
  organization's data, is the *Closing (deleting) organizations* epic
  ([#83](https://github.com/darthjee/ward/issues/83)).

## Data ownership

Two kinds of module. Here **owner** means a record's owner context, not the membership role.

- **User-owned modules** — each record belongs to one user through a logical `userId`. This is
  the default for the planned `protocol`, `car-performance` and `links`.
- **User-or-organization-owned modules** (`bank`):
  - every **owner-root** record has **exactly one owner, either a user or an organization**,
    stored as two nullable, indexed, **logical** references (`user_id`, `organization_id`) with
    a DB check constraint that exactly one is set;
  - **child records inherit the owner through their root** and never store a copy;
  - the user reference means **owner, never creator**: an organization record has `user_id`
    `NULL` even though a member created it, so a personal query can never return it. There is
    no `created_by` column (see the *Authorship / audit trail* epic,
    [#95](https://github.com/darthjee/ward/issues/95));
  - a user reads or changes a personal record only if they own it, and an organization record
    only if they are a member;
  - organization data belongs to the organization and outlives its creator's membership or
    account status.
- Each module page states which kind it is. **"Personal" is a context label only**: it is not an
  organization and not a flag on `Organization`.
- Ward's global `is_admin` still covers **accounts only**: no access to anyone's personal data
  nor to any organization's data.
- Moving a record between owners and sharing a personal record with an organization are
  deferred (epics [#93](https://github.com/darthjee/ward/issues/93) and
  [#94](https://github.com/darthjee/ward/issues/94)).

## Bill reminders

Organizations have **no reminder recipient setting**. Neither an organization nor its members get
reminders for organization bills, and no organization preference or delivery row exists
([Bank → Reminders](../bank/bills.md#reminders)). Member reminders are deferred
([#432](https://github.com/darthjee/ward/issues/432)).

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

## Deferred

- Joining organizations (invites, members, leave, transfer):
  [#82](https://github.com/darthjee/ward/issues/82)
- Closing (deleting) organizations: [#83](https://github.com/darthjee/ward/issues/83)
- Organization-creation rate limit: [#84](https://github.com/darthjee/ward/issues/84)
- Move a record between owners: [#93](https://github.com/darthjee/ward/issues/93)
- Share a personal record with an organization:
  [#94](https://github.com/darthjee/ward/issues/94)
