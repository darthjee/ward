# Verify counts, lint and coverage

- `docker-compose run --rm ward_tests yarn test:integration`: total must equal the "before" run
  (93 `it`/`it.each` calls; jest's reported total includes the 7 `it.each` cases). Compare the
  full test titles before/after to confirm a one-to-one match, and record before/after run time
  for the PR.
- `wc -l` every new/changed file under `backend/src/database/tests/integration/` — all ≤ 300.
- `docker-compose run --rm ward_tests yarn lint` and `yarn typecheck` — clean (no new warnings in
  the support files: max-lines, jsdoc).
- `docker-compose run --rm ward_tests yarn coverage` — passes, coverage not decreased (no
  production code is touched).

## Files to Change
- None (verification only).
