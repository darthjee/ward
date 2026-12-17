# Record baseline counts and coverage
Before moving anything, record the baseline so the PR can show nothing changed: suite and test
counts plus coverage percentages (statements/branches/functions/lines) from the unit/e2e run,
and suite and test counts from the integration run.

Commands (docker-compose only):
- `docker-compose run --rm ward_tests yarn coverage`
- `docker-compose run --rm ward_tests yarn test:integration`

## Files to Change
- None (measurement only).
