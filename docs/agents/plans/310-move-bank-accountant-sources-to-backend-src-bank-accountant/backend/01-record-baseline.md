# Record the baseline

Before touching any file, run these on the current `issue-310` HEAD and write down the numbers for the PR description:

- `docker-compose run --rm ward_tests yarn coverage`: the unit+e2e suite and test counts, plus the statements / branches / functions / lines percentages.
- `docker-compose run --rm ward_tests yarn test:integration`: the integration suite and test counts.

Record them in the same shape #261 used, for example: "265 suites / 4793 tests (unit and e2e), 31 suites / 207 tests (integration), coverage 98.51 / 96.08 / 98.34 / 98.85 (statements / branches / functions / lines)". If a run fails on timeouts caused by CPU contention, rerun it.

## Files to Change
- None. This step only measures.
