# Plan: Split bank transfers doc into sub-docs

Issue: [268-split-bank-transfers-doc-into-sub-docs.md](../../issues/268-split-bank-transfers-doc-into-sub-docs.md)

## Overview

`docs/agents/modules/bank/transfers.md` (327 lines) becomes a short index plus three topic
sub-docs in `docs/agents/modules/bank/transfers/` (`model.md`, `operations.md`,
`cross-cutting.md`), following the precedent of `bills.md` + `bills/` (#209) and
`reconciliation.md` + `reconciliation/` (#267). Content moves verbatim; only headings, relative
links and intra-doc anchors are adjusted. Inbound links whose target section moves are
retargeted, and the doc trees (`modules/bank.md`, `index.md`, `folder-structure.md`) list the
new sub-docs.

Docs-only, owned by the architect (no specialist agent has work).

## Context

Section map of the current file (line numbers from `transfers.md` at planning time):

| Section (lines) | Destination |
|---|---|
| Intro + routes / screens links (1–13) | index `transfers.md` |
| `## Scope` (15–30) | index |
| `## Link model` (32–56) | `transfers/model.md` |
| `## Creating a transfer` (58–82) | `transfers/operations.md` |
| `## Edit and delete` (84–107) | `transfers/operations.md` |
| `## Pair rule` (109–129) | `transfers/model.md` |
| `## Bill payments` (131–138) | `transfers/operations.md` |
| `## Link and unlink` (140–156) | `transfers/operations.md` |
| `## Validation when linking` (158–175) | `transfers/operations.md` |
| `## Unlinking` (177–187) | `transfers/operations.md` |
| `## Reconciliation` (189–199) | `transfers/operations.md` |
| `## Concurrency and locks` (201–219) | `transfers/cross-cutting.md` |
| `## Roles and data sensitivity` + `### The transfer field` (221–254) | `transfers/cross-cutting.md` |
| `## Caching` (256–268) | `transfers/cross-cutting.md` |
| `## Performance` (270–283) | `transfers/cross-cutting.md` |
| `## Edge cases` (285–299) | `transfers/cross-cutting.md` |
| `## Alternatives considered` (301–312) | index |
| `## Deferred` (314–320) | index |
| `## Links` (322–327) | index |

Each section keeps its heading text and level so its GitHub anchor slug is unchanged
(`#pair-rule`, `#edit-and-delete`, `#creating-a-transfer`, `#caching`, `#bill-payments`,
`#the-transfer-field`, ...); only the file part of inbound links changes.

## Steps

- [01 — Create `transfers/model.md`](plan/01-create-model-doc.md)
- [02 — Create `transfers/operations.md`](plan/02-create-operations-doc.md)
- [03 — Create `transfers/cross-cutting.md`](plan/03-create-cross-cutting-doc.md)
- [04 — Reduce `transfers.md` to an index](plan/04-reduce-transfers-to-index.md)
- [05 — Retarget inbound links and update doc trees](plan/05-retarget-inbound-links.md)
- [06 — Verify sizes, coverage and links](plan/06-verify.md)

## Notes

- The issue lists the inbound anchors from `backend/routes/bank/transfers.md`,
  `backend/routes/bank/transactions.md`, `architecture/caching.md` and `modules/bank.md`. Exploration
  found two more that move: `modules/bank/reconciliation/lifecycle-and-locks.md` and
  `modules/bank/reconciliation/decisions.md` both link `../transfers.md#pair-rule`, which must
  become `../transfers/model.md#pair-rule` (step 05).
- `backend/routes/bank/transactions.md` links `transfers.md#the-transfer-field` twice; that is the
  **routes** doc `backend/routes/bank/transfers.md` (which has its own `## The transfer field`),
  not the module doc, so it stays unchanged.
- `AGENTS.md`, `.claude/agents/*` and `.github/agents/*` have no reference to
  `modules/bank/transfers.md` at planning time; step 06 re-checks.
- Links to the file itself (`specs.md`, `modules/bank/*.md`, `ui/linked-transfers.md`,
  `bills/payments.md`, routes docs) stay valid since the index keeps the path; only anchored
  links whose section moved need changes.
- No CI job checks docs; verification is manual (step 06).
