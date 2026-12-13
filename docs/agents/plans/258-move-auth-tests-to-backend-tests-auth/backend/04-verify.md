# Verify against the baseline

Run the full check set and compare with step 01:

- `docker-compose run --rm ward_tests yarn test` — same suite and test counts.
- `docker-compose run --rm ward_tests yarn test:integration` — same suite and test counts (both auth integration specs still run).
- `docker-compose run --rm ward_tests yarn coverage` — no `tests/` file in the report. Percentages may shift slightly because the 18 helper files leave the denominator (see Notes in [backend.md](../backend.md)); record both numbers for the PR.
- `docker-compose run --rm ward_tests yarn lint` and `yarn typecheck` — pass, and cover `tests/auth/**`.
- `docker-compose run --rm ward_tests yarn build` — emits `dist/main.js` and no test files (check that `dist/` has no `tests/` folder or `*spec*` / `*test-support*` files).
- `git grep -n "src/auth/tests\|auth/tests/" -- backend docs .claude` returns only the issue file.
- `backend/src/auth/tests/` does not exist.

## Files to Change
- None.
