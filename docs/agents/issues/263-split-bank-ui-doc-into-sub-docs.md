# Issue: Split bank UI doc into sub-docs

## Description

`docs/agents/modules/bank/ui.md` is 406 lines long, above the 300-line limit. Split it into an index doc plus topic sub-docs, following the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`).

Parent epic: #262.

## Problem

The bank UI doc exceeds the 300-line limit for docs, which makes it hard to navigate and to load as agent context.

## Expected Behavior

- Every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc.
- All references to moved sections are updated (`AGENTS.md`, `docs/agents/index.md`, `.claude/agents/*`, `.github/agents/*`, cross-links between docs, and same-page anchors that now cross files), with no broken links.
- Docs-only change: no code changes.

## Solution

### Proposed split

- `modules/bank/ui/linked-transfers.md`: linked transfers (link/unlink, create and linked rows).
- `modules/bank/ui/reconciliation.md`: the reconciliation UI.
- `modules/bank/ui/providers-and-bills.md`: providers (including accountant hand-off), schedule fields and bill history, add/edit bill.
- `modules/bank/ui/calendar.md`: the calendar page.
- The index `modules/bank/ui.md` keeps the context and links, display locale, bank menu, shared pages, and the short accounts/debts/investments sections.

Estimated sizes, from the current section lengths: index ~110 lines, `linked-transfers.md` ~67, `reconciliation.md` ~76, `providers-and-bills.md` ~107, `calendar.md` ~54.

The original file becomes a short index doc that keeps the overview and links to the sibling `ui/` folder, like `bills.md` does for `bills/`.

The `#accounts`, `#debts` and `#investments` anchors stay in the index, so the links from `accounts.md`, `debt.md` and `investment.md` keep working unchanged.

### Reference updates

Links to sections that move (they must be repointed or they break):

- `modules/bank/transfers.md:13`: `ui.md#linked-transfers-create-and-linked-rows` → `ui/linked-transfers.md#…`.
- `modules/bank/reconciliation.md:7`: `ui.md#reconciliation` → `ui/reconciliation.md`.
- `modules/bank/provider-expense.md:24`: `ui.md#providers` → `ui/providers-and-bills.md#providers`.

Same-page anchors inside `ui.md` that cross files after the split:

- `ui.md:43` (Bank menu, stays in the index): `#calendar` → `ui/calendar.md`.
- `ui.md:183` (Reconciliation → `ui/reconciliation.md`): `#schedule-fields-and-bill-history` → `providers-and-bills.md#schedule-fields-and-bill-history`.
- `ui.md:225` (Debts, stays in the index): `#schedule-fields-and-bill-history` → `ui/providers-and-bills.md#schedule-fields-and-bill-history`.

Whole-file links: repoint to the specific sub-doc when the link is about one topic, and keep the index when it is about the bank UI in general:

- `docs/agents/specs.md`: row "Linked transfers" (line 148) → `ui/linked-transfers.md`; row "Reconciliation" (line 149) → `ui/reconciliation.md`; row "Split provider" (line 151) → `ui/providers-and-bills.md`.
- `modules/bank/bills.md:7` ("pages are in ui.md") → `ui/providers-and-bills.md`.
- `architecture/frontend.md:59` (the `providers/, bills/` comment) → `ui/providers-and-bills.md`; `architecture/frontend.md:234` stays on the index.
- `modules/bank.md:32`: keep the `bank/ui.md` row but reword it as the index, and add one row per sub-doc (same shape as the `bank/bills/*` rows); `modules/bank.md:64` stays on the index.
- `.claude/agents/frontend.md:42` and `.github/agents/frontend.agent.md:42`: keep pointing at `docs/agents/modules/bank/ui.md`, adding "and its `ui/` sub-docs"; keep both files identical.
- Relative links inside the moved sections gain one `../` level (e.g. `transfers.md` → `../transfers.md`).

### Index navigation

In `docs/agents/index.md`, nest the four sub-docs under `[UI](modules/bank/ui.md)`, like `bills/` is nested under Bills. Label the calendar entry "Calendar page" to tell it apart from `bills/calendar.md`.

### Testing strategy

The repo has no link checker, so verify by hand in the PR:

- `wc -l docs/agents/modules/bank/ui.md docs/agents/modules/bank/ui/*.md`: all under 300.
- `grep -rn "ui.md#" docs .claude .github AGENTS.md`: every remaining anchor exists in the index.
- `grep -n "](#" docs/agents/modules/bank/ui.md docs/agents/modules/bank/ui/*.md`: every same-page anchor exists in its own file.
- Every relative link in the new `ui/` files resolves (check the `../` depth).
- The sections add up to the original (no section lost or duplicated).
