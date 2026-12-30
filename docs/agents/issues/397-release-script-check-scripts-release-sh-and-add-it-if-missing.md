# Release script: check scripts/release.sh and add it if missing

## Context

Releasing the application is a manual sequence today. One command should take the repository from "`main` is ready" to "the tag is pushed".

- Released: the application. An `X.Y.Z` tag deploys it from CircleCI.
- Versions: README ("Current Version", "Next Release"), `backend/package.json`, `frontend/package.json`, handled by `scripts/bump_version.sh`. The `version` file holds base image pins, not the app version.
- `scripts/bump_version.sh` uses `sed -i ''` (BSD syntax), so it fails with GNU sed; check that too.
- Required check: probably `test` (the workflow name); confirm on a real PR.
- Closest model: `scripts/release.sh` and `scripts/release/` in darthjee/citadel.

## What needs to be done

First check that `scripts/release.sh` does not already exist (it did not on 2026-12-30). If it does, review it against the checklist below instead of writing a new one. Otherwise add it with its parts, tests and release docs.

### How a release script should look

One command takes the repository from "`main` is ready" to "the tag is pushed":
bump versions, release branch from `origin/main`, PR, wait for CI, squash merge, wait for CI on `main`, tag.
The script never deploys or publishes by itself: CI does that from the tag.

### Layout

One concern per file (split past roughly 150 to 200 lines). The entry point only sources the parts and runs `main`, ending with `{ main "$@"; exit; }`.
Each part has a header comment (globals read and set, functions used). Check classification stays pure (no `gh` calls).

    scripts/release.sh
    scripts/release/{args,preflight,branch,pr,checks,merge,main_ci,tags}.sh
    scripts/bump-version.sh

### Reference (Pidgey)

- [scripts/release.sh](https://github.com/darthjee/pidgey/blob/main/scripts/release.sh) and [scripts/release/](https://github.com/darthjee/pidgey/tree/main/scripts/release)
- [scripts/bump-version.sh](https://github.com/darthjee/pidgey/blob/main/scripts/bump-version.sh)
- [.circleci/config.yml](https://github.com/darthjee/pidgey/blob/main/.circleci/config.yml) (tag filters)
- [Release runbook](https://github.com/darthjee/pidgey/blob/main/docs/agents/deployment/operations.md)

## Acceptance criteria

- [ ] `scripts/release.sh` exists with its parts, tests and release docs
- [ ] `set -euo pipefail`; no arguments only prints the usage; everything is validated before anything changes
- [ ] Clean tree required (untracked files count); branch created from `origin/main`
- [ ] The bump runs all its checks before writing and is harmless to run twice
- [ ] Green requires a named check that succeeded; a failed query is retried, never green
- [ ] Confirmation before the merge and before each tag; no input means "no"
- [ ] Merge pinned with `--match-head-commit`; CI waited for again on the merge commit
- [ ] The PR's merge commit is tagged; tags are never moved; each tag is pushed explicitly
- [ ] Only release PRs from this repository are resumed; branch names are parsed with a strict pattern
- [ ] Exit codes: 1 general, 2 arguments, 3 CI failed, 4 conflicts, 5 cannot merge or timed out, 6 registry wait
- [ ] Manual release documented; script tested with stubbed `gh`, `git` remote and registry
- [ ] Optional, only if needed: `--dry-run`, `--yes`, resume, registry wait, several targets
