# Plan: Split bills docs

Issue: [209-split-bills-docs.md](../../issues/209-split-bills-docs.md)

## Overview

Turn `docs/agents/modules/bank/bills.md` (411 lines) into an index plus three parts under
`docs/agents/modules/bank/bills/` (`provider-bills.md`, `payments.md`, `calendar.md`), retarget
every inbound link to a moved anchor, list the parts in the three navigation pages, and then
prune the two blocks that restate the routes pages (pay / skip **Check order**, **Calendar
range**). Documentation only — owned by the `architect` (no specialist agent has work).

## Context

- Same index-plus-parts shape as `docs/agents/backend/routes/bank.md` after #205 and
  `docs/agents/backend/routes/auth.md` after #207.
- The issue mandates **two commits**: commit 1 is a pure move (steps 01 and 02 below), commit 2
  is the pruning (step 03) and is the only commit that deletes text. Step 04 is verification,
  whose before / after inventories go in the PR body.
- Current headings of `bills.md` (line numbers): `# Bank — Bills` (1), `## Scope` (12),
  `## Provider bills` (34), `### Kinds` (88), `## Schedule fields` (123), `## One-off bills`
  (154), `## Recurrence` (182), `## Occurrence shape` (207), `## Paying, skipping and undoing`
  (232), `### Payment keys` (257), `## Validation` (313), `## Bill history` (331),
  `## Data sensitivity and ownership` (345), `## Owning module` (368), `## Edge cases` (387),
  `## Deferred` (399).
- Target anchors already exist in the routes pages: `backend/routes/bank/bills.md#pay-skip-and-undo`
  (line 58 states the check order), `backend/routes/bank/provider-bills.md` (line 42 states the
  per-bill check order, which adds `:dueDate` 404), `backend/routes/bank/calendar.md` (line 9
  states the range rule, `400 VALIDATION_FAILED`).

## Steps

- [01 — Split bills.md into index plus three parts](plan/01-split-page.md)
- [02 — Retarget inbound links and list the parts](plan/02-retarget-links-and-indexes.md)
- [03 — Prune the duplicated check order and calendar range](plan/03-prune-duplicates.md)
- [04 — Verify inventories and links](plan/04-verify.md)

## Notes

- No CI job covers `docs/`; verification is by `grep` (step 04). No host tooling is needed —
  plain `grep` / `sed` on markdown is enough, nothing to run through docker-compose.
- Links in `backend/routes/bank/provider-bills.md` to `bills.md#bill-history` and
  `bills.md#pay-skip-and-undo` (lines 39, 41) are relative to the **routes** folder
  (`routes/bank/bills.md`), not the module page — leave them alone.
- The anchor `#paying-skipping-and-undoing` has no inbound links today; it moves to
  `bills/payments.md` with its section.
- The index's intro paragraph should still read naturally after the split; a short pointer such
  as "the entity is in [Provider bills](bills/provider-bills.md)" is fine, but do not restate
  content that lives in a part.
- `docs/agents/issues/85-reconciliation.md` is an unrelated untracked file in the worktree; do
  not stage it.
