# Frontend Plan: Recurring transfers: frontend

Main plan: [plan.md](plan.md)

## Overview
Build the schedule client and shared labels, then the list (with menu and routes), the form, the detail page and the ledger marker. Each step ships its own Jasmine specs under `frontend/specs/`, mirroring the source path.

## Context
Part of Epic #228. The schedule API exists; no backend, Calendar, Navi or proxy change. Folding the spec into the permanent docs belongs to #428.

Spec: [recurring transfers](docs/agents/specs/recurring-transfers/specs.md)
Spec revision: `sha256:5a6b3109e00046f197825b36f85dbd4cdfe55acf8ad537bccce240b46d5ee319`
The spec wins on technical detail; the issue on scope.

### API facts confirmed against the backend
- Base: `contextPath(context, '/bank/transfer-schedules...')`, `.json` suffix. Lists answer `{ transfer_schedules, pagination }` and `{ occurrences, pagination }`; one record answers `{ transfer_schedule }`; skip answers `{ occurrence }`; delete and unskip answer `204`.
- `source_account` / `destination_account` are `{ id, name, type, archived }` or `null`. No currency is included, and a `null` account gives no id.
- PATCH rejects `frequency`, `status`, unknown keys and an empty body. `due_month` is rejected on `monthly`. `null` clears `description`, `notes` and `ends_on`.
- The ledger field is `transfer.schedule_id` (inside `transfer`, next to `counterpart`).

### Shared conventions
- New pages live in `assets/js/components/resources/bank/transfer_schedules/` (`common/`, `pages/`, `pages/hooks/`, `pages/controllers/`, `pages/helpers/`), following the `categories` layout.
- Reuse `BankPagination`, `BankErrorAlert`, `ConfirmModal`, `EmptyAccountList`, `pageFromHash`, `runLoad` / `buildLoadEffect`, `classifyError`, `formatMoney`, `parseAmount`, `formatDate`, `monthName`, `SECTION_BY_TYPE` and `ledgerPageHref`.
- Helpers are plain exported objects with private `renderX` functions, `Map` lookups, at most 300 lines per file and complexity 10.
- The owner context is captured on mount. Route ids are read with `Router.extractContextParams`.
- Controls: `useCan(ACTIONS.WRITE)` for create, edit, pause, resume, stop and skip; `useCan(ACTIONS.DELETE)` for delete and unskip.

## Steps

- [01 — Client, section base and labels](frontend/01-client-and-labels.md)
- [02 — Menu, routes and list page](frontend/02-menu-and-list.md)
- [03 — New and edit form](frontend/03-schedule-form.md)
- [04 — Detail page, actions and history](frontend/04-detail-page.md)
- [05 — Ledger "Scheduled" marker](frontend/05-ledger-marker.md)

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)
- `frontend`: `docker-compose run --rm ward_fe yarn build` (CI job: `upload_fe_files`, tag builds only; it builds through `deploy_frontend.sh build`, so run this locally as the equivalent)

During development use `docker-compose run --rm ward_fe yarn test` and `yarn lint_fix` the same way. Never run `yarn` / `npm` on the host.

## Notes
- The schedule response has no account currency. The form therefore loads accounts with `archived: true` and filters active ones for the options, so that an archived current account keeps its currency and label. This is a small widening of the issue's "load active accounts"; archived accounts are never offered except as the schedule's current one.
- A `null` account has no id, so the select can only show an "Unavailable account" placeholder; leaving it untouched omits the field from the PATCH.
- "Today" for Unskip and the 366-day Skip next bound is the UTC date, never `localToday()`.
- `next_occurrence` may be a past date from a cached response; the spec accepts this. The skip failure path reloads.
- No permanent docs are changed here (#428).
