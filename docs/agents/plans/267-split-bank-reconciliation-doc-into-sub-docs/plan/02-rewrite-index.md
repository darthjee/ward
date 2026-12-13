# Rewrite reconciliation.md as the index

Reduce `docs/agents/modules/bank/reconciliation.md` to the index, keeping verbatim:

- Title and intro (lines 1–8); adjust the last intro sentence if needed so it says the page is the
  overview and the model/rules live in the sub-docs below.
- `## Overview` (9–25).
- `## Data sensitivity and ownership` with `### Input bounds` (259–298).
- `## Mismatch surfacing` (299–304).

After the Overview, add a `## Sub-docs` section (same style as `modules/bank/bills.md`'s
table) — `| Page | Contents |`:

| Page | Contents |
| --- | --- |
| [Model](reconciliation/model.md) | The `Reconciliation` entity and `bank_reconciliations` columns, formulas, queries and indexes |
| [Lifecycle and locks](reconciliation/lifecycle-and-locks.md) | Statement lifecycle (open, finish, cancel, undo), the lock matrix, the pair rule for linked transfers |
| [Operations](reconciliation/operations.md) | Migration, concurrency, memory |
| [Decisions](reconciliation/decisions.md) | Product decisions, alternatives considered, deferred work |

Existing links in the kept sections (`../bank.md`, `../../backend/routes/bank/reconciliations.md`,
`ui/reconciliation.md`, `transactions.md#balance`, the `#reconciliation-caching` route anchor) keep
their current paths. Remove the moved sections entirely so each lives in exactly one place.

## Files to Change
- `docs/agents/modules/bank/reconciliation.md` — becomes the index (overview, data sensitivity, mismatch surfacing, sub-doc table)
