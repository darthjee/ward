# Create the four sub-docs

Create the folder `docs/agents/modules/bank/reconciliation/` and move the sections listed below
out of `docs/agents/modules/bank/reconciliation.md` **verbatim** (same headings, same text), only
rewriting links. Each sub-doc starts with a `# Bank — Reconciliation — <Topic>` title and a
one-line intro linking back to the index (`[Reconciliation](../reconciliation.md)`), mirroring
`modules/bank/bills/*.md`.

| File | Sections (lines on `main`) |
| --- | --- |
| `model.md` | `## Reconciliation entity` (48–88), `## Formulas` with `### Queries and indexes` (89–125) |
| `lifecycle-and-locks.md` | `## Statement lifecycle` (126–146), `## Lock matrix` with `### Pair rule (linked transfers)` (147–176) |
| `operations.md` | `## Migration` (177–211), `## Concurrency` (212–242), `## Memory` (243–258) |
| `decisions.md` | `## Product decisions` (26–47), `## Alternatives considered` (305–319), `## Deferred` (320–330) |

Link rewrites inside the moved content (files are one folder deeper):

- `model.md`
  - line 69 `accounts.md#name-uniqueness` → `../accounts.md#name-uniqueness`
  - line 92 `#alternatives-considered` → `decisions.md#alternatives-considered`
  - line 120 `../../backend/routes/bank/reconciliations.md#reconciliation-locks-on-existing-routes`
    → `../../../backend/routes/bank/reconciliations.md#reconciliation-locks-on-existing-routes`
- `lifecycle-and-locks.md`
  - line 162 `accounts.md#statements` → `../accounts.md#statements`
  - line 163 `../../backend/...` → `../../../backend/...` (same anchor)
  - line 165 `provider-expense.md` → `../provider-expense.md`
  - line 170 `transfers.md#pair-rule` → `../transfers.md#pair-rule`
- `decisions.md`
  - line 38 `#mismatch-surfacing` → `../reconciliation.md#mismatch-surfacing` (stays in index)
  - line 44 `#pair-rule-linked-transfers` → `lifecycle-and-locks.md#pair-rule-linked-transfers`
  - line 46 `#deferred` — unchanged (same file)
  - line 329 `transfers.md#pair-rule` → `../transfers.md#pair-rule`
  - GitHub issue URLs unchanged
- `operations.md` — no relative links today; re-check after moving.

## Files to Change
- `docs/agents/modules/bank/reconciliation/model.md` — new; entity + formulas
- `docs/agents/modules/bank/reconciliation/lifecycle-and-locks.md` — new; lifecycle + lock matrix
- `docs/agents/modules/bank/reconciliation/operations.md` — new; migration, concurrency, memory
- `docs/agents/modules/bank/reconciliation/decisions.md` — new; product decisions, alternatives, deferred
