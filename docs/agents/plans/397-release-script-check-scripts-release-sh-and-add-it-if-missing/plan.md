# Plan: Release script: check scripts/release.sh and add it if missing

Issue: [397-release-script-check-scripts-release-sh-and-add-it-if-missing.md](../issues/397-release-script-check-scripts-release-sh-and-add-it-if-missing.md)

## Overview
`scripts/release.sh` does not exist, so it is added with its parts, ported from `darthjee/citadel`, together with plain bash tests (local, compose and CircleCI) and a release runbook. `scripts/bump_version.sh` is rewritten so it works with both BSD and GNU sed.

## Agents involved

- [infra](infra.md)
- [architect](architect.md)

## Shared contracts

- Usage: `scripts/release.sh --project [X.Y.Z] [--yes] [--dry-run]`, `--help`; no arguments prints the usage only.
- Default version: README "Next Release". Release branch: `release/project-X.Y.Z` (parsed with a strict pattern). Tag: `X.Y.Z`.
- Required check: `test` (the CircleCI workflow check run, seen succeeding on PR #396 and on `main`). Codacy checks are ignored.
- Bump: `scripts/bump_version.sh` keeps its name; it updates README, `backend/package.json` and `frontend/package.json`, not `version`.
- Exit codes: 1 general, 2 arguments, 3 CI failed, 4 conflicts, 5 cannot merge or timed out (6, registry wait, is not used).
- Tests: `docker-compose run --rm scripts_tests`, running `bash scripts/tests/release_test.sh`; CircleCI job `scripts_tests`.
- Runbook: `docs/agents/deployment/release.md`.
