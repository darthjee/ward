# infra Plan: Release script

Main plan: [plan.md](plan.md)

## Shared contracts

See [plan.md](plan.md#shared-contracts): usage, branch and tag names, required check `test`, exit codes, `scripts_tests` service and job.

## Steps

- [01 — Fix bump_version.sh](infra/01-fix-bump-version.md)
- [02 — Add release.sh and its parts](infra/02-release-script.md)
- [03 — Add tests, compose service and CI job](infra/03-tests-and-ci.md)

## CI Checks
- `scripts/`: `docker-compose run --rm scripts_tests` (CI job: `scripts_tests`)
- `.circleci/`: `docker-compose run --rm circleci config validate`

## Notes
- Closest model: `darthjee/citadel` `origin/main` (local checkout `/Users/darthjee/projetos/orca/citadel`, read with `git show origin/main:<path>`): `scripts/release.sh`, `scripts/release/`, `scripts/bump_version.sh`, `scripts/tests/release_test.sh`.
- Never run `release.sh` against the real repository or push tags.
