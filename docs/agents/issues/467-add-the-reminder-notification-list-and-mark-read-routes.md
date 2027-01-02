**Spec hub:** [docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

# Add the reminder-notification list and mark-read routes

## Context

The in-app inbox for Bank bill reminders needs personal routes to list items and mark one read. Backend Bank module only.

This issue implements part of the spec for #451. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [api.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/api.md), [specs.md → Scope](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md#scope)

## What to do

- Add GET `<base>/reminder-notifications.json?page=` (newest first, 50 per page, read and unread together) and PATCH `<base>/reminder-notifications/:id.json` with the body `{ "read": true }`.
- Take the owner from the JWT only, keep the CSRF guard on PATCH, and declare the cache classes (`user-scoped` for the list, `never` for mark-read, which invalidates the owner's `/bank` prefix).
- Add no route that creates, edits the content of, or deletes an item, and no Navi warm-up entry.
- Out of scope: creating items (the sweep) and sweep invalidation.
- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- The response holds only the fields in `api.md`. A page past the end is an empty list; a bad, repeated or unknown query parameter is `400 VALIDATION_FAILED`.
- Mark-read is idempotent, keeps the first `read_at` and changes nothing else. Missing, malformed and foreign ids give the same `404`.
- Organization contexts get `404` on both routes, and the inbox is readable whatever the preference or email state.
- Tests cover the list and mark-read items in the Required tests of `api.md`, including cross-origin refusal and cache headers, using seeded items.

## Dependencies

Blocked by "Add the in-app reminder preference and notification storage".

## Implementation notes

- The routes belong to the lazy Bank module and follow the existing reminder routes: owner-scoped under `bank`, personal only (`PersonalOnlyGuard`), writes declared `never` and invalidating `/bank`.
- The list uses strict query validation (as the ledger query does) with the shared page parser and pagination block; the `:id` of mark-read uses the shared strict id parser, so a malformed id is the uniform `404`.
- The stored `amount` is a four-decimal column (for example `99.9000`). Both routes return it with the item currency's decimal places (`99.90` for BRL, no decimals for JPY), and `null` when not set.
- Mark-read returns the item in the same shape as a list entry, with `read: true`.
- The storage this issue depends on (table, entity and index) is already on `main`.

## Autonomous decisions

- **Scope boundaries:** the two backend routes and their tests only; no frontend, sweep, proxy, Navi, migration or other module changes (stated by the issue and the spec).
- **Alternative solutions:** none reopened; page-based listing of stored snapshots, with no cursors or counter, as the spec fixes it.
- **Edge cases:** `amount` is re-formatted by the item's currency, since the column keeps four decimals (`api.md` example and the existing amount convention).
- **Edge cases:** repeated or concurrent mark-read calls keep the first `read_at`, by writing it only while it is still empty (idempotency stated by the spec).
- **Mark-read response:** the same item shape as the list, with no extra fields (`api.md`: "the item").
- **Backward compatibility:** additive only; no existing route, response or data changes.
- **Testing strategy:** Jest tests for the list and mark-read items of the Required tests in `api.md`, using seeded items; sweep invalidation tests stay with the sweep.
- **Performance and security:** bounded at 50 rows per page over the existing `(user_id, created_at, id)` index; every lookup is filtered by the JWT user, and no item content is logged.
- **Owning module:** Bank (lazy); no new module and no access to another module's data.
- **Data sensitivity and ownership:** personal financial data, readable and markable only by its owner; organization contexts get `404`.
- **Memory footprint:** no new dependency or always-on code.
- **Caching:** list is `user-scoped`, mark-read is `never` and invalidates the owner's `/bank` prefix, no Navi warm-up (stated by the spec).
- **Permanent documentation:** folding these routes into the permanent docs is left to the spec's fold issue #452 (assumption: smallest scope, and the spec hub names that issue as the folder).
- **Empty list pagination:** an empty inbox reports `total_pages: 1` and `total_count: 0`, and a page past the end keeps the requested `page` (the existing shared Bank pagination block).
- **Error precedence on mark-read:** organization contexts get `404` before the body is read; in the personal context an invalid body is `400 VALIDATION_FAILED` whatever the id, as on the other Bank write routes.
- **Ownership lookup:** mark-read looks the item up by `id` and the JWT user together, so a foreign id is never read or written on its own (the existing owner-scoped convention).
- **Code placement:** the list and mark-read logic is a service of the lazy `BankModule`, reached from a thin controller through the module loader (the existing Bank convention).

## Follow-ups

- The reminder preference rows in `docs/agents/backend/routes/bank.md` do not yet show `in_app_enabled`; the fold (#452) should cover it.
