# Repoint external references

Update every link to a moved section, and point topic-specific whole-file links at the
relevant sub-doc. Links that are about the bank UI in general stay on the index.

Anchors to moved sections (would break otherwise):

- `docs/agents/modules/bank/transfers.md:13`: `ui.md#linked-transfers-create-and-linked-rows` →
  `ui/linked-transfers.md#linked-transfers-create-and-linked-rows`.
- `docs/agents/modules/bank/reconciliation.md:7`: `ui.md#reconciliation` → `ui/reconciliation.md`.
- `docs/agents/modules/bank/provider-expense.md:24`: `ui.md#providers` →
  `ui/providers-and-bills.md#providers`.

Topic-specific whole-file links:

- `docs/agents/specs.md`: row "Linked transfers" (line 148) → `modules/bank/ui/linked-transfers.md`;
  row "Reconciliation" (line 149) → `modules/bank/ui/reconciliation.md`; row "Split provider"
  (line 151) → `modules/bank/ui/providers-and-bills.md`.
- `docs/agents/modules/bank/bills.md:7`: "pages are in [ui.md](ui.md)" →
  `ui/providers-and-bills.md`.
- `docs/agents/architecture/frontend.md:59` (the `providers/, bills/` tree comment) →
  `docs/agents/modules/bank/ui/providers-and-bills.md`; line 234 stays on the index.
- `docs/agents/modules/bank.md:32`: keep the `bank/ui.md` row reworded as the index, add one
  row per sub-doc (same shape as the `bank/bills/*` rows); line 64 stays on the index.

Navigation and agent definitions:

- `docs/agents/index.md`: nest under `[UI](modules/bank/ui.md)` the entries Linked transfers,
  Reconciliation, Providers and bills, and "Calendar page" (labelled so to differ from
  `bills/calendar.md`).
- `docs/agents/folder-structure.md:86`: add the `ui/` sub-docs next to `ui.md` (e.g. `ui.md`
  with `ui/linked-transfers.md`, `ui/reconciliation.md`, `ui/providers-and-bills.md`,
  `ui/calendar.md`). Not listed in the issue, but it enumerates bank sub-pages.
- `.claude/agents/frontend.md:42` and `.github/agents/frontend.agent.md:42`: keep
  `docs/agents/modules/bank/ui.md`, add "and its `ui/` sub-docs". Keep both files identical
  (`diff` them).

Unchanged: `accounts.md:102`, `debt.md:64`, `investment.md:26` (anchors stay in the index).

## Files to Change
- `docs/agents/modules/bank/transfers.md` — repoint anchor.
- `docs/agents/modules/bank/reconciliation.md` — repoint anchor.
- `docs/agents/modules/bank/provider-expense.md` — repoint anchor.
- `docs/agents/modules/bank/bills.md` — point at `ui/providers-and-bills.md`.
- `docs/agents/modules/bank.md` — index row reworded, four sub-doc rows added.
- `docs/agents/specs.md` — three rows repointed.
- `docs/agents/architecture/frontend.md` — line 59 comment repointed.
- `docs/agents/index.md` — nested sub-doc entries.
- `docs/agents/folder-structure.md` — list the `ui/` sub-docs.
- `.claude/agents/frontend.md` — mention `ui/` sub-docs.
- `.github/agents/frontend.agent.md` — same change, identical to the `.claude` copy.
