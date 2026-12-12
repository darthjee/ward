# Plan: Split bank UI doc into sub-docs

Issue: [263-split-bank-ui-doc-into-sub-docs.md](../../issues/263-split-bank-ui-doc-into-sub-docs.md)

## Overview

Split the 406-line `docs/agents/modules/bank/ui.md` into a short index plus four topic
sub-docs under `docs/agents/modules/bank/ui/`, following the `bills.md` + `bills/` precedent
(#209), then repoint every reference to moved sections. Docs-only: no code changes. All files
are in the architect's scope (`docs/agents/`, plus the agent-definition files, which have no
specialist owner), so there is no agent split.

## Context

- `AGENTS.md` caps files at 300 lines; `ui.md` is 406.
- Current section line ranges in `ui.md` (used to cut the sub-docs):
  - Intro, Context and links, Display locale, Bank menu, Shared pages: 1-68 (stay in index).
  - Linked transfers: link / unlink + create and linked rows: 69-135 (~67) → `ui/linked-transfers.md`.
  - Reconciliation (with its six `###` subsections): 136-211 (~76) → `ui/reconciliation.md`.
  - Accounts, Debts, Investments: 212-245 (stay in index, so `#accounts`, `#debts`,
    `#investments` anchors from `accounts.md`, `debt.md`, `investment.md` keep working).
  - Providers (+ Accountant hand-off), Schedule fields and Bill history, Add / edit bill:
    246-352 (~107) → `ui/providers-and-bills.md`.
  - Calendar: 353-406 (~54) → `ui/calendar.md`.
- Parent epic: #262.

## Steps

- [01 — Create the four sub-docs](plan/01-create-sub-docs.md)
- [02 — Reduce ui.md to an index](plan/02-reduce-index.md)
- [03 — Repoint external references](plan/03-repoint-references.md)
- [04 — Verify by hand](plan/04-verify.md)

## Notes

- The issue's reference list omits `docs/agents/folder-structure.md:86`, which lists `ui.md`
  among the bank sub-pages; step 03 adds the `ui/` sub-docs there too.
- Links in `docs/agents/issues/` and `docs/agents/plans/` of past issues are historical and are
  not updated.
- Move text verbatim (only link paths change) so no content is lost or reworded.
- `.claude/agents/frontend.md` and `.github/agents/frontend.agent.md` must stay identical.
