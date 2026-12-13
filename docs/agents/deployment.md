# Deployment

How Ward is released: what triggers a deploy, what each CircleCI job does, how the backend
reaches Render and the rest reaches the SSH host, how a release goes live and is rolled back,
and what the maintainer sets up by hand. This page and its parts match `.circleci/config.yml`,
`bin/image.sh`, `scripts/deploy.sh`, `scripts/render.sh` and `backend/bin/server.sh`. Update
them in the same PR that changes any of those files.

For the full CI job table (including test and lint jobs) and the base-image Dockerfile, see
[architecture/infra.md](architecture/infra.md). For every environment variable, see
[environment-variables.md](environment-variables.md).

## Overview

Ward ships to two targets, released together from one semver tag:

- **Render** (free tier, 512 MB) runs the NestJS backend. Render builds the backend image
  itself from the tag. CI only points the deploy branch at the tag and waits until the deploy
  is live.
- **An SSH host** serves everything else through the Tent proxy: Tent itself, the proxy
  configuration, the custom extension, and the built frontend (`static/`). CI uploads each piece
  into a staging directory for the workflow, then swaps the staged release into place in one
  step.

Out of scope for the release pipeline:

- **Navi cache warm-up.** Most of Ward's data is user-scoped, and no warm-up job runs after a
  release (see [cache-warmer.md](cache-warmer.md)).

## Parts

| Document | Covers |
|----------|--------|
| [Pipeline](deployment/pipeline.md) | Triggers, the CircleCI job graph and job images, the base-image matrix and versioning, and where `deploy_frontend.sh` comes from |
| [Render](deployment/render.md) | The backend on Render: build, `bin/server.sh` start, `scripts/deploy.sh` deploy and hardening |
| [SSH host](deployment/ssh-host.md) | The proxy and frontend: staging directory, `setup_ssh`, `deploy_frontend.sh` actions, uploads, release swap and rollback |
| [Security](deployment/security.md) | Host-key pinning, where each secret lives, the deploy SSH key and paths, and the proxy cache |
| [Releasing](deployment/releasing.md) | Releasing a version, CircleCI project variables, the provisioning checklist and first-release checks |

## Reference

- `deploy_frontend.sh` 0.12.0: https://github.com/darthjee/docker/blob/main/scripts/0.12.0/home/sbin/deploy_frontend.sh
- Tent image shipping the script: https://github.com/darthjee/tent/blob/main/dockerfiles/tent/Dockerfile
- Closest precedent (Render + SSH + base-image matrix): https://github.com/darthjee/kerghan/blob/main/.circleci/config.yml
