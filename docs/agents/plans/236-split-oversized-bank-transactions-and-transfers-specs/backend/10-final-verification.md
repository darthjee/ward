# Final verification

1. Run `wc -l` on every touched spec and every new support file under
   `backend/src/bank/tests/`. All must be ≤ 300 lines.
2. Confirm the per-source-file test counts match the step 01 baselines. Sum the counts of
   each original file's split files with
   `docker-compose run --rm ward_tests yarn test src/bank/tests/<prefix> --verbose`.
   The total suite count must also match. No production class is split, so no
   difference is expected.
3. Run the full checks and compare coverage against the baseline. Coverage must not drop;
   new support files must be fully exercised.
   - `docker-compose run --rm ward_tests yarn lint`. Run `yarn lint_fix` first to fix
     import ordering.
   - `docker-compose run --rm ward_tests yarn typecheck`
   - `docker-compose run --rm ward_tests yarn coverage`
4. Optionally run
   `docker-compose run --rm ward_tests npx eslint --rule '{"max-lines": ["warn", 300]}' src/bank/tests`
   to preview the future rule.
5. In the PR description, list the per-file baseline and result (lines and tests).

## Files to Change
- None, unless verification shows a fix is needed.
