# Reduce ui.md to an index

Remove the moved sections from `docs/agents/modules/bank/ui.md`. It keeps: the intro, Context
and links, Display locale, Bank menu, Shared pages, Accounts, Debts, Investments.

- Reword the intro so it describes the index and add a short "Sub-docs" list (placed right after
  the intro, before "Context and links") linking `ui/linked-transfers.md`,
  `ui/reconciliation.md`, `ui/providers-and-bills.md` and `ui/calendar.md`, each with a one-line
  summary — same shape as `bills.md` pointing at `bills/`.
- Bank menu (old line 43): `[Calendar](#calendar)` → `[Calendar](ui/calendar.md)`.
- Debts (old line 225): `#schedule-fields-and-bill-history` →
  `ui/providers-and-bills.md#schedule-fields-and-bill-history`.
- Keep the `## Accounts`, `## Debts`, `## Investments` headings unchanged (anchors in use).
- Target size ~110 lines, well under 300.

## Files to Change
- `docs/agents/modules/bank/ui.md` — trimmed to the index, sub-doc links added, two anchors repointed.
