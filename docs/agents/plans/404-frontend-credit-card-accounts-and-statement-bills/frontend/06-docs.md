# Permanent docs

Owner: architect.

- UI: Credit cards menu entry, routes, list / detail / create / edit, cycle fields, bill history,
  no transfers on cards.
- Calendar: `credit_card` entries, account-level payment route, no charge checkbox, revolving
  totals.
- Remove the "frontend not implemented" notes (#404).
- Frontend architecture: `credit_cards/` in the Bank tree.

## Files to Change

- `docs/agents/modules/bank/ui.md`
- `docs/agents/modules/bank/ui/calendar.md`
- `docs/agents/modules/bank/ui/providers-and-bills.md` (Bill history also covers cards)
- `docs/agents/modules/bank/ui/linked-transfers.md` (says every account type gets the actions)
- `docs/agents/modules/bank/ui/reconciliation.md` (cards included, no sign negation)
- `docs/agents/modules/bank/credit-card.md` (link the UI; drop the Frontend bullet)
- `docs/agents/modules/bank.md`
- `docs/agents/architecture/frontend.md`
