# Verify line counts, content and links

1. `wc -l docs/agents/modules/bank/reconciliation.md docs/agents/modules/bank/reconciliation/*.md`
   — every file under 300 lines.
2. Content check: every `##`/`###` heading of the original (`git show main:docs/agents/modules/bank/reconciliation.md | grep '^#'`)
   appears exactly once across the index and the four sub-docs; diff the moved bodies against
   the original to confirm only link targets changed.
3. Link check over `docs/agents/` (excluding `plans/` and `issues/`), `AGENTS.md`,
   `.claude/agents/` and `.github/agents/`: for every relative markdown link, the target file
   exists and, when it carries `#anchor`, a heading in the target slugifies to that anchor
   (GitHub rules: lowercase, drop punctuation except `-`, spaces → `-`). A small throwaway
   script in the scratchpad is fine; do not commit it. No language tooling is needed on the host
   beyond shell (`grep`/`sed`/`awk`); if a script runtime is required, run it via
   `docker-compose run`.
4. `grep -rn 'reconciliation.md#' docs/agents AGENTS.md .claude/agents .github/agents` (excluding
   plans/issues) — no remaining anchor points at a section that left the index.
5. `git diff --stat` touches only `docs/agents/` — no code changes.

## Files to Change
- None (verification only)
