# Frontend Plan: Frontend: show and edit `counterparty` in the transaction form and ledger

Main plan: [plan.md](plan.md)

## Steps

- [01 — Client whitelist](frontend/01-client-whitelist.md)
- [02 — Form fields controller](frontend/02-form-fields-controller.md)
- [03 — Form hook state and handler wiring](frontend/03-form-hook-state.md)
- [04 — Form rendering](frontend/04-form-render.md)
- [05 — Ledger table rendering](frontend/05-table-render.md)

## CI Checks

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes

- Depends on the backend sub-issue of #87 that adds `counterparty` to `Transaction` and
  accepts/returns it via the API. Confirm it is merged before starting; the shape is already
  decided (plain nullable string, same as `notes`), so there is nothing to re-derive, but if the
  field isn't actually present on the API yet, stop and report rather than guessing.
- The two orderings in this issue are independent and both explicit: the **button** toggle
  order is "Notes, then Counterparty" (issue's `renderButtons` bullet), and the **ledger row**
  order is "description, then counterparty, then notes" (issue's `LedgerTableHelper.jsx`
  bullet). Step 04 keeps the in-form field-row order consistent with the button order
  (Notes row, then Counterparty row) since the issue only dictates an order for the buttons and
  the table; there is no basis to invent a third, different order for the form's field rows.
- `counterparty` is a single-line `text` input in the form (`type: 'text'`), explicitly not a
  `textarea` like `notes` — the issue is explicit on this point.
- No backend, cache, infra, proxy, or security changes: no new endpoint, no authentication or
  authorization change, no new response field beyond what the backend sibling issue already
  exposes. Not dispatching `security`/`data-access`/`cache` review for this issue.
- `isDirty`/`confirmDiscard` in `ledgerFormFields.js` are already generic over every key in
  `values`, so `counterparty` is covered automatically — no change needed there (per the issue).
- `docs/agents/modules/bank/ui.md` is intentionally **not** updated — its Ledger bullet already
  omits `notes`, so it isn't an itemized field list to begin with (per the issue).
