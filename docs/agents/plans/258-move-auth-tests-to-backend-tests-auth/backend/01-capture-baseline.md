# Capture baseline numbers

Before moving anything, record the numbers the acceptance criteria compare against, on the current `issue-258` branch:

- `docker-compose run --rm ward_tests yarn test` — number of test suites and tests.
- `docker-compose run --rm ward_tests yarn test:integration` — number of test suites and tests.
- `docker-compose run --rm ward_tests yarn coverage` — statements / branches / functions / lines percentages, and whether any `auth/tests/` file appears in the report (the 18 helpers are expected to).

Keep these numbers for step 04 and the PR description.

## Files to Change
- None.
