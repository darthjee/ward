# Issue: Split bank reconciliation doc into sub-docs

## Description

`docs/agents/modules/bank/reconciliation.md` is 330 lines long, above the 300-line limit for agent docs. Split it into a short index doc plus a sibling folder of topic sub-docs.

Parent epic: #262.

## Problem

Agent docs must stay under 300 lines so agents can load them whole. `modules/bank/reconciliation.md` has grown to 330 lines and now mixes the data model, the lifecycle and locks, operational concerns (migration, concurrency, memory) and product decisions in one page.

## Expected Behavior

- `modules/bank/reconciliation.md` becomes an index doc and every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc, moved verbatim apart from link fixes.
- Every link to the doc keeps working, including anchor links, and the doc trees list the new sub-docs.
- Docs-only change: no code changes.

## Solution

Follow the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`), as also applied in #263–#266: the original file becomes a short index that keeps the overview and links to a sibling folder of topic sub-docs.

### Proposed split

| File | Sections moved there (current line ranges) |
| --- | --- |
| `modules/bank/reconciliation/model.md` | Reconciliation entity, Formulas (with its Queries and indexes subsection), about 78 lines |
| `modules/bank/reconciliation/lifecycle-and-locks.md` | Statement lifecycle, Lock matrix (with its Pair rule (linked transfers) subsection), about 51 lines |
| `modules/bank/reconciliation/operations.md` | Migration, Concurrency, Memory, about 82 lines |
| `modules/bank/reconciliation/decisions.md` | Product decisions, Alternatives considered, Deferred, about 48 lines |
| `modules/bank/reconciliation.md` (index) | Intro, Overview, Data sensitivity and ownership (with Input bounds), Mismatch surfacing, plus a table linking the four sub-docs |

### References to update

- **Anchor links** that point at moved sections must be retargeted to the sub-doc:
  - `reconciliation.md#lock-matrix` → `reconciliation/lifecycle-and-locks.md#lock-matrix`, in `modules/bank/transactions.md`, `modules/bank/transfers.md`, `modules/bank/provider-expense.md` and `modules/bank/bills/payments.md`.
  - `reconciliation.md#reconciliation-entity` → `reconciliation/model.md#reconciliation-entity`, in `modules/bank/transactions.md`.
- **Plain links** to `reconciliation.md` (`accounts.md`, `transactions.md`, `provider-expense.md`, `ui/reconciliation.md`, `backend/routes/bank/reconciliations.md`, `product.md`, `specs.md`, `modules/bank.md`) still resolve to the index; repoint one to a sub-doc only when its context clearly names a moved topic.
- **Links inside the moved content** must be rewritten for the new folder depth (one level deeper), and cross-links between sub-docs must use the new paths.
- **Doc trees**: add the Reconciliation entry and its four sub-docs to `docs/agents/index.md` under Bank (it is not listed there today), and list the sub-pages in the `modules/` row of `docs/agents/folder-structure.md`. Update `modules/bank.md`'s table row if its description needs to mention the sub-docs.
- Check `AGENTS.md`, `.claude/agents/*` and `.github/agents/*` for references; none link to this doc today.

### Acceptance criteria

- Every resulting file is under 300 lines.
- Every section of the original lives in exactly one place.
- A link check over `docs/agents/`, `AGENTS.md`, `.claude/agents/` and `.github/agents/` finds no broken file or anchor links.
- No code changes.

## Benefits

- The reconciliation docs fit within the 300-line limit and agents can load only the topic they need.
- The layout matches the bills, auth, deployment and frontend splits, so the docs stay consistent.
