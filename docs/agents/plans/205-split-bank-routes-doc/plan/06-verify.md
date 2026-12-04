# Verify inventory, links and anchors

1. Inventory after: run the step-01 extraction over `docs/agents/backend/routes/bank.md` and
   `docs/agents/backend/routes/bank/*.md` with the same filter. Sorted lists must be
   identical; `sort | uniq -d` on the controller-table list must print nothing (no route
   twice).
2. Pure-move check: every non-heading, non-link line of the old page must still exist in the
   new set. A practical check is to diff the old page's lines (from `git show HEAD:...`)
   against the concatenation of the new files after normalising heading levels and link
   targets; the only extra lines allowed are the part H1s, back-links, the `calendar.md` lead,
   the `## Parts` list, and the hub/module entry sentences.
3. `grep -rn 'routes/bank\.md#' docs/agents --include='*.md' | grep -v -e 'docs/agents/issues/' -e 'docs/agents/plans/'`
   — only `#shared-rules`, `#minimum-role`, `#settings` may remain.
4. `grep -rnE 'routes/bank/[a-z-]+\.md(#[a-z0-9-]+)?' docs/agents` plus every `](...)` inside
   `routes/bank/*.md` — check each file exists and each anchor matches a heading in it
   (GitHub slug rules: lowercase, spaces → `-`, punctuation dropped).
5. Check every relative `../../../modules/...` link from the parts resolves.
6. Walk `docs/agents/backend/routes.md`, `docs/agents/index.md`, `docs/agents/summary.md`,
   `docs/agents/modules/bank.md` and confirm each link opens the intended file/anchor.
7. Put the before and after inventories in the PR description.

## Files to Change

- None (verification only).
