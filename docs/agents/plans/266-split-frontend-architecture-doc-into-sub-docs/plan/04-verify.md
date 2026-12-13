# Verify sizes and links

Run read-only checks on the host (plain shell utilities only; no language tooling):

1. `wc -l docs/agents/architecture/frontend.md docs/agents/architecture/frontend/*.md` — every
   file under 300 lines.
2. Content preservation: the original section headings (`Stack`, `Directory layout (current)`,
   `Auth flow`, `Login modal`, `Display locale`, `User approval`,
   `Owner context (organizations)`, `Permissions (organization roles)`, `API errors`,
   `No Vite proxy to the backend`) each appear exactly once across the index + sub-docs; diff
   the moved bodies against `git show HEAD:docs/agents/architecture/frontend.md` to confirm
   only link targets / cross-reference wording changed.
3. `grep -rn 'architecture/frontend\.md#' docs AGENTS.md README.md .claude .github`
   (excluding `docs/agents/plans` and `docs/agents/issues`) returns nothing.
4. For every relative link in the four sub-docs, the index, and the six edited files, confirm
   the target file exists (resolve relative to the linking file) and, for `#anchor` links,
   that the target heading exists.

## Files to Change

- None (verification only)
