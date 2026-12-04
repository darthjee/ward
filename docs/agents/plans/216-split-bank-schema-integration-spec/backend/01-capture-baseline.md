# Capture baseline test titles
Before touching anything, record the current list of tests so parity can be proven later.

Run `docker-compose run --rm ward_tests yarn test:integration --verbose` (or use `--json --outputFile=...` inside the container), and extract the full titles of the tests from `bank-schema.integration-spec.ts`. Drop the top-level `bank schema (MySQL)` segment, because the new files may rename it. Sort the remaining titles and save them to a scratch file outside the repo. Expect 69 entries: 63 `it` plus 6 `it.each`, and each `it.each` yields one case over `SCHEDULE_TABLES = [DEBT_DETAILS]`.

Do not commit the baseline file.

## Files to Change
- none (read-only step)
