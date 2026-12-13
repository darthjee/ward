# Plan: Split bank reconciliation doc into sub-docs

Issue: [267-split-bank-reconciliation-doc-into-sub-docs.md](../../issues/267-split-bank-reconciliation-doc-into-sub-docs.md)

## Overview

`docs/agents/modules/bank/reconciliation.md` (330 lines) is split into a short index doc plus a
sibling folder `docs/agents/modules/bank/reconciliation/` holding four topic sub-docs
(`model.md`, `lifecycle-and-locks.md`, `operations.md`, `decisions.md`). Content moves verbatim
apart from link fixes; inbound anchor links are retargeted and the doc trees list the new pages.
Docs-only change, owned by the architect (no specialist agent has work).

## Context

Agent docs must stay under 300 lines. The split follows the precedent of #209
(`modules/bank/bills.md` + `modules/bank/bills/`) and #263–#266. Parent epic: #262.

Current section map of `docs/agents/modules/bank/reconciliation.md` (line ranges on `main`):

| Lines | Section | Destination |
| --- | --- | --- |
| 1–8 | Title, intro | index |
| 9–25 | Overview | index |
| 26–47 | Product decisions | `reconciliation/decisions.md` |
| 48–88 | Reconciliation entity | `reconciliation/model.md` |
| 89–125 | Formulas (incl. `### Queries and indexes` at 102) | `reconciliation/model.md` |
| 126–146 | Statement lifecycle | `reconciliation/lifecycle-and-locks.md` |
| 147–176 | Lock matrix (incl. `### Pair rule (linked transfers)` at 167) | `reconciliation/lifecycle-and-locks.md` |
| 177–211 | Migration | `reconciliation/operations.md` |
| 212–242 | Concurrency | `reconciliation/operations.md` |
| 243–258 | Memory | `reconciliation/operations.md` |
| 259–298 | Data sensitivity and ownership (incl. `### Input bounds` at 270) | index |
| 299–304 | Mismatch surfacing | index |
| 305–319 | Alternatives considered | `reconciliation/decisions.md` |
| 320–330 | Deferred | `reconciliation/decisions.md` |

Expected sizes: model ~78 lines, lifecycle-and-locks ~51, operations ~82, decisions ~48 (plus a
short header each), index ~71 plus the sub-doc table — all well under 300.

## Steps

- [01 — Create the four sub-docs](plan/01-create-sub-docs.md)
- [02 — Rewrite reconciliation.md as the index](plan/02-rewrite-index.md)
- [03 — Retarget inbound links and update doc trees](plan/03-retarget-links-and-trees.md)
- [04 — Verify line counts, content and links](plan/04-verify.md)

## Notes

- No CircleCI job checks docs, so there is no CI command to run; verification is the manual/scripted
  check in step 04.
- Headings must stay byte-identical when moved so GitHub-generated anchors (`#lock-matrix`,
  `#reconciliation-entity`, `#pair-rule-linked-transfers`, `#alternatives-considered`,
  `#deferred`, `#mismatch-surfacing`, `#queries-and-indexes`) keep working.
- Plain links to `reconciliation.md` from `accounts.md`, `provider-expense.md` (line 126),
  `ui/reconciliation.md`, `backend/routes/bank/reconciliations.md`, `product.md`, `specs.md` and
  `modules/bank.md` keep pointing at the index — their context is the general topic. The
  routes doc says "lifecycle and lock rules are in Reconciliation"; leaving it on the index is
  acceptable because the index table links to `lifecycle-and-locks.md`.
- `AGENTS.md`, `.claude/agents/*` and `.github/agents/*` contain no reference to this doc today;
  re-check with grep during step 04.
- Plans and issues under `docs/agents/plans/` and `docs/agents/issues/` are historical and are not
  rewritten.
