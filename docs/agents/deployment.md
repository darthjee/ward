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

## Bill reminder scheduler

Bill reminders, on both the email and in-app channels, are delivered only when something outside
the backend calls the sweep; the backend runs
no timer, cron or queue. The maintainer provisions this by hand (for example a crontab on the SSH
host):

1. Set `WARD_REMINDER_SWEEP_SECRET` (32 characters or more) and `FRONTEND_BASE_URL` on Render.
   Email must be enabled for reminder emails; with it disabled the sweep serves only the in-app
   inbox.
2. Once per UTC day, send `POST /bank/reminders/sweep.json` **through the proxy**, so its cache
   invalidation applies (no `/api` prefix exists for it), with the header `X-Ward-Sweep-Secret`,
   without `Origin` or `Sec-Fetch-Site`.
3. Use a timeout long enough for a Render cold start, retry HTTP failures, and call again while
   the response has `has_more: true`, up to a fixed number of calls.
4. Keep the secret out of the repository and of the command output.

A send left in `sending` by a crash is only reclaimed by the next day's sweep. An unset secret
turns reminders off, and a missed day is not backfilled once a bill's due date has passed. A
provider-internal scheduled worker is deferred
([#435](https://github.com/darthjee/ward/issues/435)).

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

## Scheduled transfer scheduler

[Scheduled transfers](modules/bank/transfer-schedules.md) are generated only when something
outside the backend calls the sweep. The maintainer provisions this by hand (for example a
crontab on the SSH host):

1. Set `WARD_TRANSFER_SWEEP_SECRET` on Render (32 characters or more, different from
   `WARD_REMINDER_SWEEP_SECRET`).
2. At least once per UTC day, send `POST /bank/transfer-schedules/sweep.json` **through the
   proxy**, so its cache invalidation applies (no `/api` prefix exists for it), with the header
   `X-Ward-Sweep-Secret` and no `Origin` or `Sec-Fetch-Site`.
3. Use a timeout long enough for a Render cold start, retry HTTP failures, and call again while
   the response has `has_more: true`, up to a fixed number of calls.
4. Keep the secret out of the repository and of the command output.

Extra calls are safe: a schedule already swept today is not taken again. An unset secret turns
the sweep off, and missing runs for more than the 3-day late window loses those occurrences.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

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
