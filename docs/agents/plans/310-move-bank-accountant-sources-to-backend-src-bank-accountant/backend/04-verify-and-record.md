# Verify and record the after numbers

Run through docker-compose:

- `yarn typecheck`, `yarn lint`, `yarn build`: all must pass.
- `yarn coverage`: suite and test counts must equal the baseline, and none of the four percentages may drop. `tests/bank/bank-lazy-loading.e2e-spec.ts` must pass.
- `yarn test:integration`: suite and test counts must equal the baseline.

Check that `git diff --cached -M --stat` (or `git show -M --stat`) shows the five files as renames with similarity ≥ 90%.

Re-grep `docs/agents/` for the old source paths, and update any hit. None are expected.

In the PR description, record the before and after numbers in #261's shape. Also note any file that ended up somewhere other than this plan specifies, if any.

## Files to Change
- None beyond steps 02 and 03, unless a doc hit turns up.
