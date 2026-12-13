# Verify sizes, coverage and links

Check the result before committing (read-only shell commands on the host are fine: no language
tooling is needed).

- `wc -l docs/agents/modules/bank/transfers.md docs/agents/modules/bank/transfers/*.md` — every
  file under 300 lines.
- Coverage: every `##` / `###` heading of the original file (`git show HEAD:docs/agents/modules/bank/transfers.md | grep '^#'`)
  appears exactly once across the index and the three sub-docs.
- No stale anchors: `grep -rn 'transfers\.md#' docs/agents AGENTS.md .claude/agents .github/agents`
  — no remaining `modules/bank/transfers.md#<anchor>` (or `../transfers.md#`, `bank/transfers.md#`)
  pointing at a section that moved; the routes-doc `transfers.md#the-transfer-field` links in
  `backend/routes/bank/transactions.md` are expected.
- Relative links in the new sub-docs resolve: for each `](...)` target in
  `docs/agents/modules/bank/transfers/*.md`, the file exists relative to that folder, and each
  `#anchor` matches a heading in the target file.
- No reference to `modules/bank/transfers.md` in `AGENTS.md`, `.claude/agents/*`, `.github/agents/*`
  needs updating.

## Files to Change
- None (verification only).
