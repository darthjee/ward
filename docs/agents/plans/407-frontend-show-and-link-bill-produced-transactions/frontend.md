# Frontend Plan: Frontend: show and link bill-produced transactions

Main plan: [plan.md](plan.md)

## Overview
The backend already returns `bill: { kind, id, description, due_date } | null` on ledger rows. All account detail pages render through `AccountDetailHelper` and `LedgerTableHelper`, so one insertion covers them.

## Context
Contract reference: `docs/agents/specs/per-transaction-bill-link/`. There is no single-transaction page, so only the ledger needs the marker.

## Implementation Steps

### Step 1 — BillSourceMarker component
Modelled on `common/transfers/TransferMarker.jsx`. Kind to route: `provider_bill` and `bill` go to `/bank/bills/:id/history`, `debt` goes to `/bank/debts/:id`. Return null for a null, missing or unknown-kind `bill`. Build the href with `contextHash()`. Label: `Bill: <description> · <formatDate(due_date)>`, plain React text, wrapping allowed. Insert it in `LedgerTableHelper.renderRow` under the description, leaving the other markers untouched.

### Step 2 — Specs
Each kind, null, missing and unknown; Personal and organization hrefs; escaped text; locale date; payment, withdrawal and charge rows share the identity; opening and ordinary rows have none; archived and reconcile modes keep it; other indicators and actions unchanged.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/BillSourceMarker.jsx` — new component
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx` — render it
- `frontend/specs/assets/js/components/resources/bank/common/detail/BillSourceMarkerSpec.js` — new
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelperBillSourceSpec.js` — new
- `docs/agents/modules/bank/ui.md` — ledger marker and route targets (architect)

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn test`, `yarn lint`, `yarn build`

## Notes
- The optional secondary edit link for `kind: bill` is omitted: the ledger does not know whether the source is archived (edit 404s there) and a paid bill refuses some edits.
- A deleted source arrives as `bill: null`; a stale row links and hits the target page's NotFound.
