**Spec hub:** [docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)

# Add the in-app reminder control and inbox page

## Context

The frontend must let a personal user opt in to in-app bill reminders and read them. Nothing here calls an `/orgs/:orgId` route.

This issue implements part of the spec for #451. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [frontend.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/frontend.md)

## What to do

- Extend the **Bill Reminders** section on My Account with separate **Email** and **In-app** checkboxes, the shared lead-time select, updated copy and the existing single Save.
- Add the inbox page at `#/bank/reminder-notifications` with `?page=`, unread styling, "Mark as read" and the loading, error, empty and list states.
- Add the "Reminders" header link for logged-in approved users, with no counter and no inbox fetch on page load. Bank stays lazy, and there is no polling.
- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- Save is enabled when any of the three values differs from the server's, and nothing is defaulted or stored in the browser.
- Opening the page or following the calendar link marks nothing. A failed "Mark as read" leaves the item unread and shows an error; success reloads the list.
- Tests cover every item in the Required tests of `frontend.md`.

## Dependencies

Blocked by "Add the in-app reminder preference and notification storage" and "Add the reminder-notification list and mark-read routes". It does not depend on the sweep.

Both blockers (#465 and #467) are closed, so this issue can start.

## Scope

- Frontend only (`frontend/`). The preference field and both inbox routes already exist in the Bank module, as in [api.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/api.md). Backend, proxy and Navi do not change.
- Out of scope, as in the spec hub: unread counter or badge, polling, delete, clear, mark-unread and mark-all actions, and any organization form of the inbox.

## Implementation notes

- `client/bank/RemindersClient.js`: add `in_app_enabled` to `REMINDER_FIELDS`, and add the list call (`GET /bank/reminder-notifications.json?page=`) and the mark-read call (`PATCH /bank/reminder-notifications/:id.json`, body exactly `{ "read": true }`).
- Preference section (`BillReminderSettings`, its helper and controller): Save sends all three values. Controls keep the current disabled behaviour while loading, saving or after a failed load.
- Inbox route: register it in `ROUTES_PERSONAL`, with no `SECTIONS_CONTEXT` row. It always calls the Personal context. A context switch lands on the new context's landing page.
- Inbox page: reuse the Bank list conventions (`pageFromHash`, `BankPagination`, `BankErrorAlert`, `formatDate`, `formatMoney`).
- Header link: `#/bank/reminder-notifications`, shown in the logged-in menu before "My account", hidden while logged out or pending approval.

## Edge cases

- `amount` is `null`: show "not set".
- A missing or invalid `?page=` loads page 1. An empty returned list shows the empty state, and pagination still renders when there is more than one page.
- "Mark as read" is disabled while its request is pending. On success the current page is reloaded.
- The list may be stale after a sweep that cleared no cache (accepted gap in `api.md`). The frontend adds no workaround.

## Autonomous decisions

- **Scope boundaries:** frontend only, with the spec's out-of-scope list (the issue and hub state it, and the backend routes already exist).
- **Alternative solutions:** no counter badge, polling or new module; follow `frontend.md` (already decided by the spec).
- **Save payload:** send `enabled`, `in_app_enabled` and `lead_days` together (existing convention of sending every form value).
- **Header link placement:** in the logged-in menu, before "My account" (assumption: reuses the existing logged-in and approved gate).
- **Edge cases:** invalid page falls back to 1 and empty lists follow the other Bank lists (existing convention); the button is disabled while marking (assumption: smallest guard against double requests).
- **Backward compatibility:** the API only gained a field and the section keeps its single Save and states; no stored data changes.
- **Testing strategy:** Jasmine specs covering the Required tests of `frontend.md`, plus the updated client and preference specs, and ESLint, run through `docker-compose run`.
- **Performance and security:** no fetch on page load, no owner id in requests, nothing stored in the browser, and item text rendered through React's default escaping.
- **Owning module:** Bank screens in `frontend`; no new module and no access to another module's data.
- **Data sensitivity and ownership:** financial data shown only to its personal owner, as enforced by the existing routes.
- **Memory footprint:** not applicable (frontend only, no backend code or new dependency).
- **Caching:** not applicable to this change (route cache classes are set by the existing backend routes, with no Navi warm-up entry).
- **Permanent docs:** not updated here, including `modules/auth.md` and `modules/bank/ui.md`; the fold issue #452 writes them (spec fold map and lifecycle).
- **Inbox heading:** "Reminders", matching the header link (assumption: smallest choice, as the spec names no heading).
- **Routes and context:** the calendar link is the plain `#/bank/calendar`, which resolves as Personal from any starting point; the inbox gets no `/orgs/<id>` route, so such a hash falls back as any unknown one, and visiting the inbox leaves the remembered context unchanged (existing routing convention).
- **Concurrent "Mark as read":** the pending state is per item, so other unread items stay usable (assumption: smallest scope for the disabled-while-pending rule).
- **Direct visit without a session:** no page-specific gate; follow the existing Bank pages and the shared session-expired handling (existing convention).
