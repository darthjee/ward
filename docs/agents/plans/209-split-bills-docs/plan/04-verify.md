# Verify inventories and links

Replaces specs. Run with plain `grep` on the host (markdown only, no language tooling).

1. **Inventory** — rerun the headings / backticked identifiers / `[A-Z_]{4,}` codes greps over
   `bills.md` + `bills/*.md` combined and diff against the step 01 snapshot. Every item must
   survive; the only allowed differences are the two pruned blocks, each findable as a link
   line. Paste both inventories (or the diff) in the PR body.
2. **Moved anchors** — `grep -rn 'bills\.md#' docs/agents --exclude-dir=issues --exclude-dir=plans`
   must return no `modules/bank/bills.md#…` (or `bills.md#…` from `modules/bank/`) target for
   `provider-bills`, `kinds`, `schedule-fields`, `recurrence`, `payment-keys`, `validation`,
   `bill-history`, `paying-skipping-and-undoing`. Routes-folder hits (`routes/bank/provider-bills.md`
   → its sibling `bills.md#bill-history` / `#pay-skip-and-undo`) are expected and fine.
3. **Relative links** — for each touched file, resolve every `](path#anchor)` / `](path)`
   against the file's directory: the file must exist and the anchor must match a heading
   (GitHub slug: lowercase, punctuation stripped, spaces → `-`). A small throwaway script in the
   scratchpad is fine.
4. **Navigation** — `modules/bank.md`, `index.md` and `folder-structure.md` each list the three
   parts.

## Files to Change

- None (verification only; results go in the PR description).
