# Verification and bank coherence check

Run the issue's manual checklist against the five files. Do the scans with the host's `grep` or
`rg`. They are plain text searches and need no language tooling.

Let `F` be the five files: `docs/agents/modules/bank/{bills,provider-expense,debt,investment}.md`
and `docs/agents/backend/routes/bank.md`.

1. `grep -nE 'github.com/darthjee/(ward|citadel|kerghan)/(issues|pull)/' $F`. Every hit must be
   an open issue. Check with `gh issue view <n> --json state`. Expected: 26 links, all among
   #86, #88, #89, #91, #92, #96, #97, #98, #99, #100, #101, #102, #103, #104, #140, #141.
2. Plain `#N` outside a markdown link: `grep -nE '(^|[^[])#[0-9]+' $F` gives zero hits.
3. `grep -n 'Differences from the original spec' $F` and `grep -n 'Removed routes'
   docs/agents/backend/routes/bank.md` give zero hits.
4. `grep -niE 'since #|until #' $F` and `grep -n 'until \[' docs/agents/backend/routes/bank.md`
   give zero hits. Plain "until" describing current behaviour stays.
5. `grep -niE 'reversed|was named|former|decided during implementation' $F` gives zero hits.
6. Deferred lists are intact: `bills.md` 11 rows, `provider-expense.md` 5, `debt.md` 4,
   `investment.md` 3.
7. Required content survives:
   - `bills.md`: provider holds several recurring bills.
   - `provider-expense.md`: mark-timestamp truncation.
   - `debt.md`: paired rules and currency rescale.
   - `investment.md`: merged-state pair, `maturity_date` / `liquidity_days` ranges, rate
     formatting.
   - `routes/bank.md`: `bills_summary`, the seven absent provider keys, `provider_bill`
     `OccurrenceKind`.
8. `grep -rn 'differences-from-the-original-spec\|#removed-routes' --include='*.md' .`, excluding
   `docs/agents/issues/` and `docs/agents/plans/`, gives zero hits.
9. Read each modified page top to bottom for dangling phrasing ("as mentioned above", "see the
   issue", "the former", "until now"), empty "()" and double spaces.
10. `git diff main -- $F | grep -E '^-.*\]\('` versus `^+`. Every removed link is class A or
    sits in a deleted section, and no non-issue link was lost except inside deleted sections.
11. Coherence: read `docs/agents/modules/bank.md` and
    `docs/agents/modules/bank/{accounts,transactions,reconciliation,ui}.md`. Confirm that none
    links to or relies on a deleted heading, and that none contradicts the reworded rules
    (provider bills carry the schedule; account-level payment routes are debt-only).
12. Check that headings, tables and lists render in the GitHub preview of the PR.

## Files to Change

- None. This step is verification only. Fix any finding in the step that owns the file.
