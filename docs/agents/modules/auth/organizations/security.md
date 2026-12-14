# Organizations — Security

Part of [Organizations](../organizations.md) in the [Auth module](../../auth.md).

## Security rules

- **Authentication** — every organization route requires the JWT guard (only `approved` users
  are authenticated).
- **404 before 403** — a non-member gets the uniform 404; a member whose role is too low gets
  the uniform 403. The 404 check **always runs first**, so a 403 never tells a non-member that
  an organization or record exists.
- **Uniform 404** — an unknown, non-numeric or foreign `:orgId`, and a non-member (a global
  admin included), all answer the same 404 body. Records of user-or-organization-owned modules
  are looked up only inside the active owner context, so the **wrong context** (an organization
  record on a personal route, or the reverse) answers the same 404 as an unknown id.
- **Uniform 403** — every role failure (route minimum, payment-generated transaction, rename)
  answers the same body, naming neither the resource nor the required role:

  ```json
  { "error": { "code": "FORBIDDEN", "message": "Forbidden" }, "statusCode": 403, "timestamp": "..." }
  ```

- **No `is_admin` bypass** — Ward's global admin gets no organization role.
- **Personal routes carry no user id**: personal always means the JWT user, so another user's
  personal data cannot be addressed.
- **No client-supplied owner or role** — `organizationId` comes only from the URL, after the
  membership check. `role` is never input (create always sets `owner`): the role used for every
  check comes **only from the DB membership** (`findRole`), re-read on every request.
  Organization bodies accept only `name`.
- **Organization name** — trimmed; required; at most **255 code points** (not UTF-16 units);
  no control characters (Unicode `Cc`); any other Unicode allowed. Always rendered escaped
  (React text, never HTML).
- **Minimal responses** — organization routes return only `id`, `name`, the caller's `role` and
  timestamps; never member lists or other users' ids. Records of user-or-organization-owned
  modules never expose owner fields.
- **Caching** — `GET` routes are `user-scoped` (`@CachePolicy`, `X-Cache-Allow`, cached per caller); writes are
  `never`. An organization id in the URL does **not** make a response public. Personal routes
  carry no owner in the URL, so a shared cache would leak one user's data to another: they
  **must** be `user-scoped`, with no exception. See
  [Caching](../../../architecture/caching.md).
- **Concurrent renames** — last write wins; no optimistic locking.

### `data-access` checks for user-or-organization-owned modules

The `data-access` reviewer checks, for user-or-organization-owned modules, that:

- every query is filtered through the **`OwnerContext`** resolved by `OwnerContextGuard`
  (`ownerWhere()` / `ownerSqlWhere()`);
- personal queries use **only the JWT user** as owner;
- every `/orgs/:orgId/...` route verifies the current user's membership of `:orgId` (it is
  mounted with `@OwnerScopedController()` or carries `@OwnerScoped()`);
- **no owner fields** are read from input (the URL beyond `:orgId`, or the body) or written to
  output;
- unknown id, wrong context and non-member all get a **uniform 404** with identical bodies,
  with no disclosure that a record or organization exists;
- every owner-scoped write route declares a minimum role with **`@MinOrgRole`**; organization
  routes outside the owner-scoped mechanism check the role in the service (as
  `OrganizationService.rename` does); record-dependent rules (payment-generated transactions)
  check it in the service and fail closed;
- the role **never comes from input**: only from the DB membership through `findRole`, re-read
  on every request;
- the non-member **404 comes before any 403**;
- the **403 body is uniform** (`FORBIDDEN` / `Forbidden`, no resource or role named);
- there is **no `is_admin` bypass**.

User-owned modules keep the usual per-user checks.

## Edge cases

- **Zero organizations** — the normal case: the user works in Personal.
- **Pending or denied user** — cannot log in, so reaches nothing. A denied user's memberships
  and personal data are kept but unreachable; organization data they created belongs to the
  organization.
- **Many organizations** — no cap per user. Rate-limiting `POST /orgs.json` is the
  *Organization-creation rate limit* epic ([#84](https://github.com/darthjee/ward/issues/84)).
- **Stale remembered context** — an organization the user no longer belongs to is dropped by
  the frontend (see [Frontend](../../../architecture/frontend/owner-context.md)) and
  the UI falls back to Personal.
- **Role changed mid-session** — the backend re-reads the role on every request, so a change
  applies at once. The frontend refreshes its copy of the role on any 403 (see
  [Frontend](../../../architecture/frontend/owner-context.md)).
- **A `user` cannot undo their own mistakes** — deleting a record and undoing a payment need
  `admin`, even for a record the `user` created. Authorship is deferred to the *Authorship /
  audit trail* epic ([#95](https://github.com/darthjee/ward/issues/95)).
- **Edit on payment-generated transactions** — hidden from a `user`: each ledger row carries
  `payment_generated`, and the UI shows Edit only on ordinary rows. The backend `403` stays as
  the real enforcement.
- **User deletion** — Ward has none; what would happen to personal data is left to a future
  decision.
