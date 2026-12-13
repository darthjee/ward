# Deployment — SSH host

How the proxy and the frontend are uploaded to the SSH host, released and rolled back. Part of [Deployment](../deployment.md).

This page matches `.circleci/config.yml`. Change it in the same PR as that file.

## SSH host (proxy and frontend)

### Staging directory

- Every SSH job writes to `${SSH_REMOTE_TEMP_DIR}-${CIRCLE_WORKFLOW_WORKSPACE_ID}`, which
  `deploy_frontend.sh` computes.
- There is one directory per workflow, shared by every SSH job in it. Each upload job writes its
  own sub-path (`DEPLOY_PATH`), and `release` swaps the whole directory into place.
- `CIRCLE_WORKFLOW_WORKSPACE_ID` stays the same when a workflow is re-run, so a re-run reuses its
  staging directory.

### `setup_ssh`

Every SSH job (`upload_proxy_files`, `upload_extension`, `copy_proxy_configuration`,
`upload_fe_files`, `release`) runs the reusable `setup_ssh` command before connecting. It:

1. fails when `SSH_KNOWN_HOSTS` is empty;
2. then runs `deploy_frontend.sh generate_key_file`.

No job calls `generate_key_file` outside it, so the guard and the key setup always run together.

### `deploy_frontend.sh` actions Ward uses

| Action | Used by | Purpose |
|---|---|---|
| `generate_key_file` | every SSH job, through `setup_ssh` | Write `SSH_PRIVATE_KEY` to the key file |
| `build` | `upload_fe_files` | Build the frontend into `dist/` |
| `upload` | all upload jobs | rsync `SOURCE` to `<staging>/<DEPLOY_PATH>`, creating the remote folder |
| `copy_files` | `copy_proxy_configuration` | Copy host-only files from the live release into staging |
| `release` | `release` | Swap staging into `${SSH_REMOTE_DIR}` |
| `cleanup` | `release` | Remove stale staging directories |

Per-call variables, set inline in `.circleci/config.yml`:

| Variable | Meaning |
|---|---|
| `SOURCE` | Local path to upload |
| `DEPLOY_PATH` | Sub-path inside the staging directory |
| `TARGET` | File for `copy_files`, relative to the release root |
| `EXCLUDE_FROM` | rsync `--exclude-from` file, patterns relative to `SOURCE` |
| `KEEP_OLD` | `release`: keep the previous release instead of deleting it |
| `CLEANUP_MAX_AGE_MINUTES` | `cleanup`: minimum age of staging directories to remove (default 1440) |

The connection variables (`SSH_HOST`, `SSH_PORT`, `SSH_USER`, `SSH_PRIVATE_KEY`,
`SSH_KNOWN_HOSTS`, `SSH_REMOTE_DIR`, `SSH_REMOTE_TEMP_DIR`) are CircleCI project variables; see
[CircleCI project variables](releasing.md#circleci-project-variables).

### Proxy uploads

All three jobs run in `darthjee/tent:1.1.0`.

| Job | Uploads | `DEPLOY_PATH` |
|---|---|---|
| `upload_proxy_files` | Tent itself (`/var/www/html/` from the image) | release root |
| `upload_extension` | `proxy/extension/`, with `EXCLUDE_FROM=proxy/extension.exclude` | `extension/` |
| `copy_proxy_configuration` | `proxy/prod_configuration/`, then the host-only files | `configuration/` |

- **Host-only files.** `configuration/locals.php` (secrets, backend URL) and `.htaccess` exist
  only on the host, never in the repository (the repo holds `locals.php.sample`).
  `copy_proxy_configuration` copies them from the live release into staging with
  `deploy_frontend.sh copy_files`, one call each, so the swap never drops them.
- **Extension exclude.** `proxy/extension.exclude` lists `tests/`. It sits outside the uploaded
  tree, so it is never uploaded itself, and the live `extension/` has no `tests/`.

### Frontend upload

`upload_fe_files` runs in `darthjee/vite_ward-base:0.2.0`. It prepares the `frontend/` folder
(`setup_project`), runs `deploy_frontend.sh build` to produce `dist/`, then runs `setup_ssh` and
uploads `dist/` to `<staging>/static/` (`SOURCE=dist/`, `DEPLOY_PATH=static/`). `upload` creates
the remote folder itself.

### Release swap

- `release` runs in `darthjee/vite_ward-base:0.2.0`, starts with `setup_ssh`, and runs
  `KEEP_OLD=true deploy_frontend.sh release`, which swaps the staging directory into
  `${SSH_REMOTE_DIR}`.
- **Kept releases.** With `KEEP_OLD=true`, the previous release stays as
  `${SSH_REMOTE_DIR}_old_<epoch>`. Nothing prunes these automatically. Keep the last few for
  rollback and delete older ones by hand on the host.
- **Cleanup.** `deploy_frontend.sh cleanup` runs after the swap with the default
  `CLEANUP_MAX_AGE_MINUTES` (1440, so 24h). It removes `${SSH_REMOTE_TEMP_DIR}-*` directories
  older than that. The longest wait in a workflow (the Render watch) is about 8 minutes, so a
  running workflow's staging directory is never removed.

### Rollback

Either:

- `mv` the kept `${SSH_REMOTE_DIR}_old_<epoch>` back to `${SSH_REMOTE_DIR}` on the host; or
- re-run the workflow of the previous tag. This also redeploys that tag's backend on Render.

Neither reverts database migrations.
