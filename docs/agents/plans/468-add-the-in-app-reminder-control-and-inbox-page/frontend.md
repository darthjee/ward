# Plan: Add the in-app reminder control and inbox page

Issue: [468-add-the-in-app-reminder-control-and-inbox-page.md](../../issues/468-add-the-in-app-reminder-control-and-inbox-page.md)

## Overview
Frontend-only work: an In-app checkbox in the My Account Bill Reminders section, a personal inbox page at `#/bank/reminder-notifications`, and a "Reminders" header link.

## Context
The preference field `in_app_enabled` and both inbox routes already exist in the backend (#465 and #467), so nothing outside `frontend/` changes. Everything here uses the Personal context; no `/orgs/:orgId` route is called. Out of scope: unread counter or badge, polling, delete, clear, mark-unread, mark-all and any organization form of the inbox.

Spec: [in-app notification center delivery of bill reminders](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md)
Spec revision: `sha256:2b0a0193836638c715ad4ffe1ab923bec70ede953bb099af3b85efca5fb70b2e`
The spec wins on technical detail; the issue on scope.

## Steps

- [01 — Extend the reminders client](frontend/01-extend-reminders-client.md)
- [02 — Add the In-app preference control](frontend/02-add-in-app-preference-control.md)
- [03 — Add the inbox route and page](frontend/03-add-inbox-page.md)
- [04 — Add the Reminders header link](frontend/04-add-header-link.md)

## CI Checks
Run from the repo root; never run `yarn` or `npm` on the host.

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

While developing, `yarn test` and `yarn lint_fix` can be run the same way. `docker-compose run --rm ward_fe yarn build` is a useful extra check.

## Notes
- The pull request description should carry `**Implements:** [frontend.md](docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/frontend.md)`, as the issue asks.
- Permanent docs (`modules/auth.md`, `modules/bank/ui.md`) are not updated here; the fold issue #452 writes them.
- The list may be stale after a sweep that cleared no cache (accepted gap in `api.md`). Add no workaround.
- Steps 02 and 03 depend on step 01. Step 04 should land after step 03 so the link never points at a missing page.
