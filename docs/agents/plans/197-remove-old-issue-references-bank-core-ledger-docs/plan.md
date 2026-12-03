# Plan: Remove old issue references: bank core ledger docs

Issue: [197-remove-old-issue-references-bank-core-ledger-docs.md](../../issues/197-remove-old-issue-references-bank-core-ledger-docs.md)

## Overview
Remove build, fold and dating references to closed issues from the five core bank documentation
pages, delete the four `## Differences from the original spec` sections after moving the facts not
stated elsewhere into the page bodies, and keep every note about open planned work. Documentation
only.

## Context
`docs/agents/` is read by agents implementing the next issue, so it must describe the current
system. About half of the issue links in these pages are attribution (closed issues, to remove) and
half are open deferred work (to keep). References must be removed by class, never by pattern.

All files are architect-owned documentation, so no specialist split is needed.

Closed (remove): #11, #26, #48 to #57, #71, #77, #85, #119, #124, #157, #164 to #168.
Open (keep): #86, #87, #88, #89, #90, #93, #94, #95, #96, #101, #102, #104, #141, #175, #176, #177.

## Steps

- [01 — Clean the bank overview](plan/01-bank-overview.md)
- [02 — Clean the accounts page](plan/02-accounts.md)
- [03 — Clean the transactions page](plan/03-transactions.md)
- [04 — Clean the reconciliation page](plan/04-reconciliation.md)
- [05 — Clean the UI page](plan/05-ui.md)
- [06 — Run the review checklist](plan/06-verify.md)

## Notes
- Rewriting rules: state behaviour in the present tense; keep the technical content a reference
  carried; delete sentences that only attribute or date a change; invent no rationale; leave no
  dangling sentence or empty `()`.
- Commits: one per file, with two for `bank.md` (schedule removal, provider-bill restatement).
- The `#86` notes in `transactions.md` and `reconciliation.md` are partly out of date (the transfer
  code is merged), but #187 owns that rewrite. Leave them unchanged.
- Do not touch `AGENTS.md`, `backend/routes/bank.md`, `bank/bills.md`, `bank/provider-expense.md`,
  `bank/debt.md` or `bank/investment.md`. The link in `debt.md` to
  `bills.md#differences-from-the-original-spec` is outside this issue (#198).
- Surviving headings are not renamed. Deferred notes are not merged, moved or deduplicated.
- The PR description must list the removed links and state, for each removed sentence, that its
  content is preserved in the page or was empty. The non-empty removals are the provider-bill
  definition in `bank.md`, the reconciliation subject in `reconciliation.md` and the facts moved out
  of the deleted sections. No "Environment Variables & Settings" section is needed.
- There are no automated tests or CI jobs for documentation content; step 06 is the gate.
