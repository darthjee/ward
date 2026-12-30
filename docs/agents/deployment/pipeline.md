# Deployment — Pipeline

What triggers a deploy, how the CircleCI jobs depend on each other and which images they use. Part of [Deployment](../deployment.md).

This page matches `.circleci/config.yml` and `bin/image.sh`. Change it in the same PR as either of them.

## Triggers

- Deploy jobs run **only on semver tags**: the `tags_only` anchor
  (`tags: only: /\d+\.\d+\.\d+/`, `branches: ignore: /.*/`). Branch pushes and non-semver tags
  never run a deploy job.
- Test and lint jobs run on every branch and every tag (the `all_tags` anchor), so a tag build
  runs them too.
- The `release-image` matrix also runs on every push, but `bin/image.sh` makes it a no-op unless
  the build is a tag (see [Images](#images)).

## Job graph

```
tests + lint (backend_tests, backend_integration, backend_checks,
              backend_build, backend_typecheck,
              jasmine, frontend-checks, proxy_extension_tests,
              scripts_tests)
  |
  |-- build-and-release          (+ release-production_ward-base(-arm64); Render, waits until live)
  |-- upload_proxy_files         (SSH)
  |     |-- upload_extension         (SSH)
  |     `-- copy_proxy_configuration (SSH)
  `-- upload_fe_files            (+ release-vite_ward-base(-arm64); SSH)

release  <- build-and-release, upload_proxy_files, upload_extension,
            copy_proxy_configuration, upload_fe_files,
            release-vite_ward-base(-arm64)
            (swap, then cleanup)
```

- `build-and-release`, `upload_proxy_files` and `upload_fe_files` each require all nine test, lint, build and
  typecheck jobs. A failing one blocks the whole deploy.
- `upload_extension` and `copy_proxy_configuration` require `upload_proxy_files`, so they also
  wait for the tests.
- `build-and-release` requires the `production_ward-base` matrix entries (amd64 and arm64), so
  the base image Render builds from is pushed first. `upload_fe_files` and `release` require the
  `vite_ward-base` entries, since they run in that image.
- The SSH upload jobs run in parallel with `build-and-release`.
- `release` requires **every** upload job **and** `build-and-release`. The new frontend and
  proxy never go live in front of an old or failed backend. If anything upstream fails,
  `release` never runs and the previous release keeps serving.

### Job images

| Job | Image / executor |
|---|---|
| `release-image` matrix | `machine: true` (Docker + QEMU) |
| `build-and-release` | `machine: image: ubuntu-2204:current` |
| `upload_proxy_files`, `upload_extension`, `copy_proxy_configuration` | `darthjee/tent:2.0.0` |
| `upload_fe_files`, `release` | `darthjee/vite_ward-base:0.2.0` |
| `proxy_extension_tests` | `darthjee/tent-test:2.0.0` |
| `backend_tests`, `backend_integration`, `backend_checks`, `backend_build`, `backend_typecheck`, `coverage-final` | `darthjee/circleci_ward-base:0.1.0` (see below) |
| `jasmine`, `frontend-checks` | `darthjee/circleci_node:0.2.1` |

The `circleci_ward-base` jobs run on every push, but `release-image` only publishes on tags. They
therefore stay on the published `0.1.0` until the first tag build publishes `0.2.0`. Move them to
`0.2.0` after that.

## Images

### Base-image matrix

- Four images, all targets of the shared `dockerfiles/base/Dockerfile`: `ward-base`,
  `circleci_ward-base`, `production_ward-base`, `vite_ward-base`.
- The `release-image` matrix builds each one for **amd64 and arm64** through `bin/image.sh`
  (`qemu`, then `push`). Each is pushed to Docker Hub as `<version>[-arm64]` and
  `latest[-arm64]`.
- Guards in `bin/image.sh`:
  - `skip_if_not_tag`: images are only pushed from a tag build;
  - `skip_if_unchanged`: skips the push when neither `dockerfiles/base/` nor `bin/image.sh`
    changed since the previous tag;
  - `FORCE_IMAGE_BUILD` overrides `skip_if_unchanged`.

### Versioning

- The `version` file holds each base image's version (all four are `0.2.0` today).
- The `version` file and every CI pin of that image move together, in the same PR. The only
  exception is the `circleci_ward-base` pin noted under [Job images](#job-images), which waits
  for the tag that publishes the new version.
- A change to the shared `dockerfiles/base/Dockerfile` (or to `bin/image.sh`'s build args)
  affects all four targets, so it means bumping every version.

### Not published

- **No backend app image.** Render builds `dockerfiles/production_ward/Dockerfile` itself, on
  top of the published `production_ward-base`.
- **No standalone image.** The SSH host runs Tent and receives files, not images.

### Where `deploy_frontend.sh` comes from

- `deploy_frontend.sh` comes from **`darthjee/scripts:0.12.0`**. Ward keeps no copy in the
  repository.
- `vite_ward-base` copies it into `/usr/local/sbin/` (the base Dockerfile's `SCRIPTS_IMAGE`
  pin).
- `darthjee/tent:2.0.0` already ships it in `/usr/sbin/`.
- Jobs call it by name (`deploy_frontend.sh <action>`), found on `PATH`.
