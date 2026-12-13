# Deployment — Render

How the backend is built, started and deployed on Render. Part of [Deployment](../deployment.md).

This page matches `scripts/deploy.sh`, `scripts/render.sh` and `backend/bin/server.sh`. Change it in the same PR as any of them.

## Render (backend)

### Build

Render builds `dockerfiles/production_ward/Dockerfile` from the **tag branch**: CI points the
service's deploy branch at the tag, then triggers the deploy. Auto-deploy is off on the service.

### Start: `backend/bin/server.sh`

- `backend/bin/server.sh` (committed as executable, `set -e`) `cd`s to the app root, then:
  1. runs `yarn migration:run:prod`, which is
     `typeorm migration:run -d dist/database/data-source.js` (compiled JS, so production needs no
     `ts-node`);
  2. then runs `exec node dist/main.js`.
- It **fails fast**: a failed migration stops the container, so Render marks the deploy failed
  instead of serving on an unmigrated schema.
- The image uses `CMD ["bin/server.sh"]` with `ENTRYPOINT []` (which clears the
  `docker-entrypoint.sh` inherited from the node base image), run from `/home/node/app`. The
  Render Docker command is also `bin/server.sh`. The dev `migration:run` / `migration:revert`
  (ts-node) scripts are unchanged.
- Rolling back a release does not revert migrations. See
  [architecture/infra.md](../architecture/infra.md#migrations-on-production-boot).

### Deploy: `scripts/deploy.sh`

`build-and-release` runs `scripts/deploy.sh update_deploy_branch`, then
`scripts/deploy.sh deploy`:

- `checkLastVersion` runs **before** the service is repointed. When HEAD is not the tag, the job
  exits 0 without touching Render.
- `deploy` triggers the deploy and **polls it until it is `live`**.
- The states `build_failed`, `update_failed`, `pre_deploy_failed`, `canceled` and `deactivated`
  all exit 1 and fail the job.

### Executor and hardening

- `build-and-release` runs on `ubuntu-2204:current`, which provides curl 7.76 or later and `jq`.
- `scripts/render.sh` calls the API with `curl --fail-with-body`, so a Render API error fails
  the job and prints the error body.
- `required_service_id` in `scripts/deploy.sh` exits 1 when no service is named
  `$RENDER_SERVICE_NAME`, instead of sending `PATCH /v1/services/` with an empty id.
- Both scripts set `pipefail`, so an API failure inside a `request | jq` pipeline fails the job.
