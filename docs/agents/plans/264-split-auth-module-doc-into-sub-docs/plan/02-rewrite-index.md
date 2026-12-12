# Turn auth.md into an index

Rewrite `docs/agents/modules/auth.md` so it keeps only:

1. The title and overview paragraph (current lines 1–7), unchanged.
2. A `## Parts` table (same shape as `modules/bank/bills.md`'s "Parts" table) replacing the
   current "Sub-pages" paragraph, one row per sub-doc with a one-line concern summary:
   - [Routes](auth/routes.md) — `/auth/*.json` route table, admin tool routes (`AdminController`), organization routes (`OrganizationController`), cache classes
   - [Entities](auth/entities.md) — the `auth_` tables and their columns
   - [JWT/refresh-token flow](auth/jwt-refresh.md) — access-token cookie, refresh-token rotation, the session-lookup gate
   - [Device-authorization flow](auth/device-authorization.md) — entity, routes, status machine, poll-token contract, enumeration safety, hardening limits
   - [Admin authorization and events](auth/admin-and-events.md) — the `isAdmin` claim and provisioning, `user.registered`, `password-recovery.requested`
   - [User approval](auth/user-approval.md) — existing, unchanged
   - [Organizations](auth/organizations.md) — existing, unchanged
3. `## CSRF protection`, verbatim. Its phrase "Every mutating route above" now needs to point
   at the routes sub-doc ("Every mutating route in [Routes](auth/routes.md)"). Its link to
   `../architecture/security.md#csrf` stays valid (the file does not move).
4. `## Testing`, verbatim.

Remove all moved sections from this file. The result should be about 80 lines; confirm with
`wc -l`.

## Files to Change

- `docs/agents/modules/auth.md` — reduced to overview + Parts table + CSRF protection + Testing.
