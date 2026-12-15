# Update the docs and verify

In `docs/agents/backend/routes/bank/reconciliations.md`, change
`backend/src/bank/reconciliation-conflicts.ts` to
`backend/src/bank/reconciliations/reconciliation-conflicts.ts`. The mentions in
`docs/agents/modules/bank/reconciliation/` use bare file names, or point at the entity or the migration,
so they stay. Leave the notes about the flat `src/bank/` in `docs/agents/modules/bank.md` and
`docs/agents/contributing.md` for the last sub-issue of #297.

Then verify:

1. `ls backend/src/bank backend/src/bank/dto | grep reconciliation` prints only
   `account-reconciliation-guard.ts`.
2. `git grep -nE "src/bank/(dto/)?reconciliation[a-z.-]*\.(ts|js)" -- backend docs ':!docs/agents/issues' ':!docs/agents/plans'`
   prints nothing.
3. `git diff -M --stat origin/main...HEAD` (after committing) shows 13 renames, and
   `git diff -M --summary origin/main...HEAD` shows each at about 90% or more.
4. `yarn typecheck`, `yarn lint`, `yarn build`, `yarn coverage` and `yarn test:integration` pass, with the
   same suite and test counts as the baseline from step 01 and no drop in coverage.
5. `tests/bank/bank-lazy-loading.e2e-spec.ts` passes (part of `yarn coverage`).

Record both sets of counts in the PR description.

## Files to Change
- `docs/agents/backend/routes/bank/reconciliations.md` — new path of `reconciliation-conflicts.ts`
