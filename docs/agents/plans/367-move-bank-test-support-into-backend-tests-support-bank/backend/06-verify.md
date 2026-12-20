# Verify

Run every check inside the backend container through `docker-compose run`, never on the host:
- Search `backend/`, `docs/agents/` (excluding `issues/` and `plans/`), `.claude/agents/` and `.github/agents/` for `tests/bank/support`, `test-support` and `bank/support` references. None may remain for what this issue moves.
- Confirm no `support/` folder and no `*test-support.ts` file remains under any `backend/tests/<module>/`.
- `yarn lint`, `yarn typecheck`, `yarn build` pass (commands in the CI table of `docs/agents/contributing.md`).
- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and coverage percentages are unchanged.
- Review the diff: it contains only renames, path updates, import reordering and the documentation above. Check that `in-memory/in-memory-bank-repos.ts` did not gain lines.

## Files to Change
- None (verification only; fix any failure in the step that caused it)
