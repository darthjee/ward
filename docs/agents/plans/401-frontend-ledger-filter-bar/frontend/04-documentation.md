# Documentation

`docs/agents/modules/bank/ui.md` needs updating. These files are outside `frontend/`, so the
frontend agent's scope does not cover them; the coordinator should assign this step.

- `ui.md`, "Shared pages" -> **Ledger** (and **Detail** for the Delete rule): the filter bar, the
  hash parameters, the 300 ms debounce, reset to page 1, persistence across paging and writes,
  and Delete being hidden while filtering.
- `transactions.md`: replace "The frontend controls are part of the *Ledger filters* epic" with a
  link to the UI description.

## Files to Change

- `docs/agents/modules/bank/ui.md`
- `docs/agents/modules/bank/transactions.md`
