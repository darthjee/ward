# Frontend Plan: Frontend: Transaction category picker

Main plan: [plan.md](plan.md)

## Overview
All code lives in `frontend/assets/js/components/resources/bank/common/detail/`, so every account
type that uses it gets the feature at once. The backend is already in place: transaction
responses carry `category_id` (`number | null`), `POST`/`PATCH` accept `category_id`, and an
unassignable one answers 422 `CATEGORY_NOT_FOUND`. `CategoriesClient.listCategories` already
exists; categories carry `id`, `name`, `kind` (`income`/`expense`) and `archived_at`.

## Context
Follow the counterparty pattern (#383/#384): a toggle that reveals an optional field. Out of
scope: transfer and bill-payment creation forms, creating a category from the picker, bulk
assignment, ledger filtering (#90), and category display outside the ledger.

## Steps

- [01 — Client whitelist, category options and body](frontend/01-client-and-form-fields.md)
- [02 — Picker in the inline form](frontend/02-category-picker.md)
- [03 — Load categories and handle CATEGORY_NOT_FOUND](frontend/03-load-and-wire-categories.md)
- [04 — Category line on ledger rows](frontend/04-ledger-category-line.md)
- [05 — Module docs](frontend/05-update-docs.md)

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes
- Never run `yarn`/`npm` on the host.
- ESLint caps files at 300 lines and complexity at 10. `LedgerTableHelper.jsx` (287 lines) and
  `LedgerFormHelper.jsx` (225) are close, hence the new helper files in steps 02 and 04.
- Manual verification in the running app, in both Personal and organization contexts, is asked
  for by the issue.
- Corner case: if the edited row's category is missing from the loaded list (stale list), the
  picker shows **No category** and, following the issue's fallback rule, `PATCH` sends
  `category_id: null`. The list is refetched with every ledger reload, which keeps this unlikely.
- Step 05 touches `docs/agents/`, outside `frontend/`; it is part of this plan so it is not lost.
