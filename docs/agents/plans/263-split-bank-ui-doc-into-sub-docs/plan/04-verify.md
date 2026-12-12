# Verify by hand

The repo has no link checker, so run these checks and record the results in the PR
description:

- `wc -l docs/agents/modules/bank/ui.md docs/agents/modules/bank/ui/*.md`: every file under 300.
- `grep -rn "ui.md#" docs .claude .github AGENTS.md` (ignoring `docs/agents/issues/` and
  `docs/agents/plans/`): every remaining anchor exists as a heading in the index.
- `grep -n "](#" docs/agents/modules/bank/ui.md docs/agents/modules/bank/ui/*.md`: every
  same-page anchor exists in its own file.
- Every relative link in the new `ui/` files resolves (check the `../` depth from
  `modules/bank/ui/`).
- Compare `grep "^#" ` of the original `ui.md` (`git show main:docs/agents/modules/bank/ui.md`)
  against the union of the index and sub-docs: every section appears exactly once, and a
  `git diff --stat` / word diff confirms only link paths changed in the moved text.
- `diff .claude/agents/frontend.md .github/agents/frontend.agent.md`: no output.
- `git diff --stat main`: only `.md` files changed.

## Files to Change
- None (verification only).
