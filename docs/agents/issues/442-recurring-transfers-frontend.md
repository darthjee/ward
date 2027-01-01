**Spec hub:** [docs/agents/specs/recurring-transfers/specs.md](docs/agents/specs/recurring-transfers/specs.md)

## Context

Part of Epic #228. Schedules and their API come from the schedule model and API issue of this split. This issue adds the screens that manage them, in personal and organization contexts. It does not depend on the sweep issue.

This issue implements part of the spec for #438. The spec hub is the path in this issue's `**Spec hub:**` pointer. The hub is the technical source of truth: where it and this issue disagree on technical detail, the hub wins.

**Implements:** [api-ui.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/api-ui.md), [lifecycle.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/lifecycle.md), [security-operations.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/security-operations.md), [testing.md](https://github.com/darthjee/ward/blob/main/docs/agents/specs/recurring-transfers/testing.md)

## What to do

- Add **Scheduled transfers** to the bank menu, before **Calendar**.
- Add the list, the new / edit form and the detail page with its actions and occurrence history.
- Add the "Scheduled" marker on linked ledger rows that have a `schedule_id`.
- Follow role-based controls (`useCan`), the loading, error, `404` and `409` states, and render user text escaped.
- Not in this issue: backend changes and any Calendar change.

- Carry the `**Implements:**` links above to the hub sections this issue implements.

## Acceptance criteria

- The screens behave as in the `Screens` section of `api-ui.md`.
- The frontend tests of `testing.md` pass, including a ledger response without `schedule_id`.

## Dependencies

- Blocked by the schedule model and API issue of this split.


## Implementation notes

The API this issue consumes is already in `backend/src/bank/transfer-schedules/`, including `schedule_id` on the ledger `transfer` field. All work is under `frontend/`.

- Pages: `<ui>/transfer-schedules`, `/new`, `/:scheduleId` and `/:scheduleId/edit`, for both personal and organization contexts, registered in `utils/routing/routes.js` and `components/resources/bank/common/sections.js`.
- HTTP: a transfer-schedules client in `client/bank/`, following `TransfersClient.js` (context first, whitelisted bodies).
- Reuse the shared `bank/common` pieces (pagination, error alert, confirmation modal, amount and date helpers, section-by-type links) instead of copying them.
- Marker: "Scheduled" sits with the existing transfer marker of a linked row and links to `<ui>/transfer-schedules/:scheduleId`.

## Edge cases

- `source_account` or `destination_account` may be `null` in a schedule response: show it as unavailable, and keep the form usable so another account can be picked.
- A stopped schedule offers only Delete. Opening its edit URL directly shows a readable message, not the form.
- A failed Skip or Unskip (for example from a stale cached `next_occurrence`) reloads the schedule and history and shows the message.
- An occurrence whose `transfer_id` or `source_account` is `null`, or whose account type has no section, shows no account link.
- A ledger row with a `null` or missing `schedule_id` shows no "Scheduled" marker.
- Edit also sends `amount` when the chosen source account's currency differs from the schedule's saved `currency`, not only on `currency_mismatch`; the amount is labelled and parsed in the chosen source's currency.
- Saving an edit with nothing changed sends no request (an empty PATCH is `400`) and opens the detail page.
- Changing the source clears a chosen destination that is no longer eligible (same account or another currency); the schedule's current accounts stay listed as described in `api-ui.md`.
- Blanking `description`, `notes` or `ends_on` on edit sends `null`. A blank start date is omitted from the request.

## Out of scope

- Backend changes, Calendar changes and Navi or proxy configuration.
- Folding the spec into the permanent docs, which the spec assigns to #428.

## Testing

Jasmine specs under `frontend/specs/` cover the `Frontend` section of `testing.md`. Specs, lint and build run through `docker-compose`.

## Autonomous decisions

- **Scope boundaries:** the screens, client, routes, menu entry and ledger marker only; permanent docs are left to #428 (the spec's fold map assigns them there).
- **Alternative solutions:** build on the existing shared `bank/common` pieces and client conventions, with no new dependency (existing codebase convention).
- **Edge cases:** `null` account references, stopped schedules and stale skip actions are handled as listed under Edge cases (assumption: smallest handling consistent with the API responses).
- **Dates:** the "today" used to show Unskip and to bound Skip next at 366 days is the UTC date, not `localToday()` (the spec defines today as UTC and the server enforces it).
- **Form errors:** `400` and `422` keep the typed values and show a readable message; a `409` on edit reloads the record as the spec says, and a `409` on create keeps the typed values because there is no record yet (assumption: easiest to revert).
- **Navigation:** saving a new or edited schedule opens its detail page, and deleting returns to the list (assumption: smallest consistent flow).
- **Actions:** only Stop and Delete ask for confirmation; Pause, Resume, Skip next and Unskip act directly (the spec names only Stop and Delete).
- **Backward compatibility:** additive; existing ledger rows, manual transfers and the Calendar are unchanged (spec).
- **Testing strategy:** the Jasmine matrix of `testing.md`, run through `docker-compose` (spec and project convention).
- **Performance and security:** user text is rendered escaped, no owner field is sent or shown, and lists use server pagination (spec and existing convention).
- **Owning module:** the existing `bank` module; no new module and no access to another module's data (spec).
- **Data sensitivity and ownership:** financial data follows the owner context, with role-gated controls through `useCan`; the server enforces access (spec).
- **Memory footprint:** not applicable (frontend only, no new dependency or server process).
- **Caching:** not applicable (no new route; the API already declares the cache classes and Navi warms nothing).
- **Currency change on edit:** `amount` is sent whenever the chosen source's currency differs from the saved one (the API answers `422 CURRENCY_MISMATCH` otherwise).
- **Unchanged edit:** no request is sent, since the API rejects an empty PATCH (assumption: smallest handling).
- **Account options:** load active `regular`, `debt` and `investment` accounts the way the manual transfer destinations do, excluding the chosen source from the destinations (existing codebase convention).
- **Clearing fields:** blanked optional fields are sent as `null` on edit and omitted on create; a blank start date is always omitted (assumption: matches the API field rules).
- **State labels:** occurrence states, reasons and `blocked_reason` codes are shown as readable English text, never as raw codes (assumption: consistent with the other bank screens).
- **New top-level folder:** not applicable (all work is under the existing `frontend/`, owned by the `frontend` agent).
