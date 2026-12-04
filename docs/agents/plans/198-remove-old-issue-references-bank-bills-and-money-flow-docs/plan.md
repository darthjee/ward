# Plan: Remove old issue references: bank bills and money flow docs

Issue: [198-remove-old-issue-references-bank-bills-and-money-flow-docs.md](../../issues/198-remove-old-issue-references-bank-bills-and-money-flow-docs.md)

## Overview

Documentation-only cleanup of five bank pages: `modules/bank/bills.md`,
`modules/bank/provider-expense.md`, `modules/bank/debt.md`, `modules/bank/investment.md` and
`backend/routes/bank.md`. Remove the seven history links (#50, #52, #56, #119, #125, #133) plus
the plain-text `#125` / `#50` / `#52` / `#56` markers and the word "former" on live rules. Delete
the four `## Differences from the original spec` sections and the `### Removed routes` section.
Relocate the one fact that exists only inside a deleted section (the mark-timestamp truncation in
`provider-expense.md`). Keep every link to an open issue: 26 links in prose and in the
`## Deferred` lists. Owned by the `architect` (everything is under `docs/agents/`); no specialist
agent has work.

## Context

- Sub-issue of epic #192, and the last bank sub-issue, so it also owns the coherence check
  across all bank pages (`bank.md`, `accounts.md`, `transactions.md`, `reconciliation.md`,
  `ui.md`).
- Closed (history, in scope): #50, #52, #56, #119, #125, #133. Open (roadmap, exempt): #86, #88,
  #89, #91, #92, #96, #97, #98, #99, #100, #101, #102, #103, #104, #140, #141.
- The only inbound anchor into a deleted heading is
  `modules/bank/debt.md:97` -> `bills.md#differences-from-the-original-spec`. It goes away with the
  `debt.md` section. A repo-wide grep (excluding `issues/` and `plans/`) found no other link to
  `differences-from-the-original-spec` or `removed-routes`.
- Exploration confirmed every bullet of the `bills.md` comparison section is already stated
  elsewhere in that page, so nothing has to be relocated there:
  - `paying_account: { id, name } | null` is at the Schedule fields API bullet (~line 146).
  - The 404 on `GET` / `PATCH` / `DELETE /bills/:id.json` for an archived provider, with the
    provider-bills `GET` still reading it, is under the one-offs rules (~lines 181-183) and the
    "Provider archived" edge case (~line 74).
  - "A schedule needs `bills_from`" is in Recurrence: "A schedule exists when `dueDay` and
    `billsFrom` are set" (~line 191).
  - `source_bill` on one-offs is in the occurrence table: "(recurring or one-off)" (~line 218).
  - The other #56 details are "recorded above" by the section's own wording.
- The paying-account shape bullet in `debt.md` appears nowhere else in `debt.md`. The same
  statement is in `bills.md` Schedule fields, which covers the `debt` object explicitly
  ("In the API they travel in the `debt` object ..."). The issue decides to delete the bullet,
  and this plan follows that decision.

## Steps

- [01 — bills.md](plan/01-bills.md)
- [02 — provider-expense.md](plan/02-provider-expense.md)
- [03 — debt.md](plan/03-debt.md)
- [04 — investment.md](plan/04-investment.md)
- [05 — backend/routes/bank.md](plan/05-routes-bank.md)
- [06 — Verification and bank coherence check](plan/06-verification.md)

## Notes

- Documentation only: no source, test, migration or config change. No CI job lints markdown,
  so there is no CI check to run. `AGENTS.md` is not touched, so its `_Last updated_` line is not
  bumped.
- Commit granularity (per `contributing.md`): one commit per file for the pure section
  deletions, and separate commits for the rewrites (the `bills.md` reversal sentence, the
  `routes/bank.md` payload paragraph, the `provider-expense.md` relocation). The
  `provider-expense.md` relocation and its section deletion go in the **same** commit, so the
  mark-timestamp fact is never missing from the file.
- Deviation from the issue's literal proposal for `bills.md`: the issue suggests replacing the
  #119 sentence with "A provider may hold several recurring bills." The bullet right above it
  already says "A provider ... may hold **several recurring bills** ...". The plan deletes the
  #119 sentence (rewriting rule 4: no content beyond the reference) instead of adding a
  duplicate. The Expected statement that "`bills.md` still states that a provider may hold
  several recurring bills" is still met.
- The issue's current-behaviour table also lists the Schedule-fields parenthetical "(its seven
  schedule columns were dropped by #125)" in `bills.md`, but its Proposal never rewrites it. Step
  01 covers it so that checklist item 1 (no closed-issue links remain) passes.
- Out of scope, left as is: "The migration backfilled ..." in `bills.md` (~line 152), which
  describes migration behaviour and has no issue reference, and "other periods are decided
  against", which states a current rule.
- Before opening the PR, use `gh issue view <n> --json state` to re-check that every exempt link
  is still open, #86 in particular (linked-transfers work #182-#187 is in flight). If one has
  closed, do not remove its deferred row here. Flag it in the PR as a separate content correction.
- The PR body lists the removed links and, for each removed sentence, says whether its content
  was preserved elsewhere in the page or was empty. Two were not empty: provider capacity
  (`bills.md`, already stated in the bullet above) and mark timestamp (`provider-expense.md`,
  relocated). No "Environment Variables & Settings" section is needed.
