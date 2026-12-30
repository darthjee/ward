# Deployment — Releasing

How to release a version, what the maintainer sets up by hand and what to check after the first release. Part of [Deployment](../deployment.md).

This page matches `.circleci/config.yml`, `bin/image.sh`, `scripts/release.sh` (with `scripts/release/`) and
`scripts/bump_version.sh`. Change it in the same PR as any of them.

## Releasing a version

`scripts/release.sh` takes the repository from "`main` is ready" to "the tag is pushed". It never
deploys by itself: CircleCI does that from the tag.

```bash
scripts/release.sh --project            # releases the README's "Next Release"
scripts/release.sh --project 1.2.3      # releases an explicit version
scripts/release.sh --project --dry-run  # stops after the local commit
scripts/release.sh --help               # usage (also printed with no arguments)
```

`--yes` skips both confirmations (merge and tag); the tag push deploys.

Requirements: a clean working tree (untracked files count), `gh` installed and logged in, and a
reachable `origin`. The version must be greater than the current one, and neither its tag nor the
branch `release/project-X.Y.Z` may exist.

### Stages

1. Preflight, fetch and version checks. Nothing changes until they all pass.
2. Branch `release/project-X.Y.Z` from `origin/main`, run `scripts/bump_version.sh` and commit.
3. Push the branch (`--dry-run` stops before this) and open the PR.
4. Wait for CI, ask for confirmation, then squash merge pinned with `--match-head-commit`.
5. Wait for CI on the merge commit in `main`.
6. Ask for confirmation, then tag the merge commit `X.Y.Z` and push that tag. A tag is never
   moved.

Green means a successful `test` check run with nothing else failing or pending; Codacy checks are
ignored. Each wait polls every 30s and gives up after 1800s (`RELEASE_POLL_INTERVAL`,
`RELEASE_POLL_TIMEOUT`). No answer to a confirmation means "no".

| Exit code | Meaning |
|---|---|
| 1 | General: preflight or validation failure, not confirmed, `git` or `gh` failure |
| 2 | Invalid arguments |
| 3 | CI failed, on the PR or on `main` |
| 4 | Merge conflicts |
| 5 | PR closed or not mergeable, merge refused, or timed out |

### Recovering a stopped run

The script does not resume, and it leaves the release branch checked out. A plain rerun refuses
an existing branch.

- **Before the push** (including a dry run): restore any uncommitted bump edits, then
  `git checkout main && git branch -D release/project-X.Y.Z` and rerun.
- **Pushed or PR open, not merged:** close the PR, delete the branch locally and with
  `git push origin --delete release/project-X.Y.Z`, then rerun. Or finish by hand.
- **Already merged:** a rerun refuses a version that is no longer greater than the current one,
  so tag by hand (steps 3 to 5 below).

### Releasing by hand

1. On a branch from `origin/main`, run `scripts/bump_version.sh X.Y.Z`. It sets `"version"` in
   `frontend/package.json` and `backend/package.json` and rewrites the README's
   `**Current Version:**` / `**Next Release:**` lines. Without an argument it uses *Next Release*.
2. Open a PR, wait for CI and squash merge it into `main`.
3. Get the merge commit (`gh pr view <PR> --json mergeCommit`) and confirm `test` is green on it.
4. `git fetch origin`, then `git tag X.Y.Z <sha>` (the bare version, no `v` prefix, so it matches
   `/\d+\.\d+\.\d+/`).
5. `git push origin refs/tags/X.Y.Z`. The tag build runs the tests, publishes any changed base
   images, deploys the backend and swaps in the new SSH release.

`checkLastVersion` exits without deploying when HEAD is not the tag, so tag the commit you want
to ship.

### Testing the scripts

`docker-compose run --rm scripts_tests` (CircleCI job `scripts_tests`) runs
`scripts/tests/release_test.sh`, with `gh` stubbed and a local bare repository as `origin`.

## CircleCI project variables

Set all of these under **CircleCI -> Project Settings -> Environment Variables**. The full list,
including the ones the pipeline doesn't use, is in
[environment-variables.md](../environment-variables.md#4-circleci-project-variables-deploy-pipeline).

| Variable | What it is for | How to get the value |
|---|---|---|
| `SSH_HOST` | Hostname of the SSH deploy host (proxy + static files). | The hosting provider's panel. |
| `SSH_PORT` | SSH port of that host. | The hosting provider's panel (often `22`). |
| `SSH_USER` | User the deploy logs in as. | The deploy-only account on the host. |
| `SSH_PRIVATE_KEY` | Private key of that deploy-only account, written out by `setup_ssh`. | Generate a dedicated key pair (`ssh-keygen -t ed25519`), install the public key in the host's `authorized_keys`, and paste the private key here. |
| `SSH_KNOWN_HOSTS` | Pinned host key. Every SSH call then runs with `StrictHostKeyChecking=yes`. | `ssh-keyscan -p <SSH_PORT> <SSH_HOST>`. Check the fingerprint against the provider first, then paste the full output. |
| `SSH_REMOTE_DIR` | Live release path on the host. It is swapped on every release. | Absolute path the web server serves from. |
| `SSH_REMOTE_TEMP_DIR` | Prefix of each workflow's staging directory (`${SSH_REMOTE_TEMP_DIR}-<workspace id>`). | An absolute path on the same filesystem as `SSH_REMOTE_DIR`, so the swap is a plain `mv`. |
| `RENDER_API_KEY` | Authenticates the Render API calls that deploy the backend. | Render -> Account Settings -> API Keys. |
| `RENDER_SERVICE_NAME` | Render service to deploy. The default is `ward`. | The service name in the Render dashboard. |
| `DOCKER_ID_USER`, `DOCKER_HUB_USERNAME`, `DOCKER_HUB_PASSWORD` | Publish the base images to Docker Hub. | The Docker Hub account and an access token. |

`CIRCLE_WORKFLOW_WORKSPACE_ID` is set by CircleCI itself. The Render service's own variables are
the backend runtime variables in
[environment-variables.md](../environment-variables.md#1-backend-application-runtime)
(`NODE_ENV=production`, `WARD_SECRET_KEY`, `WARD_MYSQL_*` — including `WARD_MYSQL_SSL=true`,
without which the backend refuses to boot — `FRONTEND_BASE_URL` /
`WARD_ALLOWED_ORIGINS`, `WARD_EMAILS_ENABLED` and `WARD_EMAIL_*`). Render injects `PORT`.

## Provisioning checklist

One-time manual setup by the maintainer, before the first tag.

Render service:

- [ ] Runtime **Docker**, backed by this Git repository, Dockerfile
      `dockerfiles/production_ward/Dockerfile`.
- [ ] **Auto-deploy off**: CI moves the deploy branch and triggers the deploy.
- [ ] Docker command **`bin/server.sh`**.
- [ ] The backend runtime variables set (see above). The database already exists; only its
      connection variables are set.
- [ ] The MySQL host accepts TLS, and `WARD_MYSQL_SSL=true` is set (plus `WARD_MYSQL_SSL_CA`
      when its certificate is not signed by a public CA). If the host has no TLS, use an SSH
      tunnel or a TLS-capable host instead — never run production without it.
- [ ] The service name matches `RENDER_SERVICE_NAME` (default `ward`).

SSH host:

- [ ] Create a deploy-only user and key pair, and install the public key.
- [ ] Create the parent directories of `SSH_REMOTE_DIR` and `SSH_REMOTE_TEMP_DIR`, with staging
      and kept releases outside the web root. Point the web server at `SSH_REMOTE_DIR`.
- [ ] Create `${SSH_REMOTE_DIR}/configuration/locals.php` (from
      `proxy/prod_configuration/locals.php.sample`, with `$backendHost` set to the Render URL)
      and `${SSH_REMOTE_DIR}/.htaccess`.
- [ ] Run `ssh-keyscan -p <port> <host>` and store its output as `SSH_KNOWN_HOSTS`.

CircleCI:

- [ ] Set every variable in [CircleCI project variables](#circleci-project-variables).
- [ ] Push the first semver tag, then walk the checks below.

## First-release checks

Walk these after the first tag release (and after any change to the pipeline):

- A branch push or a non-semver tag runs no deploy job. On a semver tag, no deploy job starts
  before every test and lint job has passed.
- `release` starts only after all four upload jobs and `build-and-release` succeed, and does not
  start when any of them fails.
- Docker Hub holds `<version>` and `<version>-arm64` for all four base images. A later tag with
  no change under `dockerfiles/base/` or `bin/image.sh` skips the pushes.
- Render reports the deploy `live`, and `build-and-release` succeeds only then. The Render logs
  show the migrations running before the server starts. A wrong `RENDER_SERVICE_NAME` or an
  invalid `RENDER_API_KEY` fails `build-and-release` with a clear error.
- With `SSH_KNOWN_HOSTS` empty, every SSH job fails at `setup_ssh`, before any connection. With
  a wrong host key, the connection is refused.
- All uploads of one workflow land in the same `${SSH_REMOTE_TEMP_DIR}-<workspace id>`
  directory.
- The live directory holds the preserved `configuration/locals.php` and `.htaccess`, has
  `extension/` but no `extension/tests/` and no `extension.exclude`, and its `static/` holds the
  built assets. The SPA loads through Tent 2.0.0.
  Tent's setup wizard must not show: it only appears when `configuration/` has none of
  `configure.php`, `configuration.json` or `.configured`.
- After a second release, a kept `${SSH_REMOTE_DIR}_old_<epoch>` exists, and a rollback by `mv`
  serves the previous release. Staging directories older than 24h are gone after `cleanup`.
- Neither a staging directory nor a kept release is reachable over HTTP. No CI log prints a
  backend runtime secret. A user-scoped response is not served from the proxy cache.
