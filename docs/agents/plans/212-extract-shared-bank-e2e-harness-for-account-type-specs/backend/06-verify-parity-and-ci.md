# Verify title parity and run CI checks
Re-run the Step 01 command and diff the sorted full-name lists per file against the baseline:
they must be identical (same count, same titles). Then run the full checks inside Docker:

```bash
docker-compose run --rm ward_tests yarn coverage
docker-compose run --rm ward_tests yarn test:integration
docker-compose run --rm ward_tests yarn lint
docker-compose run --rm ward_tests yarn typecheck
docker-compose run --rm ward_tests yarn build
```

All must be green with no new lint warnings in the harness (`max-lines`, jsdoc). Record the
per-file `it()` counts (before == after) for the PR description, and confirm
`git diff --stat` touches only files under `backend/src/bank/tests/`.

## Files to Change
- None (verification only).
