# Deployment — Security

Host-key pinning, secret locations, the deploy key and the proxy cache on deploy. Part of [Deployment](../deployment.md).

This page matches `.circleci/config.yml`. Change it in the same PR as that file.

## Security

### Host-key pinning

- The SSH host's public key is pinned in the CircleCI variable `SSH_KNOWN_HOSTS` (the output of
  `ssh-keyscan`). SSH connections check the host against it (`StrictHostKeyChecking=yes`)
  instead of trusting it on first use.
- Without the variable, `deploy_frontend.sh` would fall back to `StrictHostKeyChecking=no`. The
  `setup_ssh` guard fails first, before the key file is written, so that never happens.

### Where each secret lives

| Secret | Lives in | Never in |
|---|---|---|
| Backend runtime secrets (`WARD_SECRET_KEY`, `WARD_MYSQL_*`, `WARD_EMAIL_*`, ...) | Render service environment | CircleCI, the repository |
| Proxy configuration (`configuration/locals.php`) and `.htaccess` | The SSH host only | CircleCI, the repository |
| Deploy credentials (`RENDER_API_KEY`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, Docker Hub) | CircleCI project variables | Render, the repository |

CI holds **deploy credentials only**. It never needs a backend runtime secret, and no job calls
`render.sh get_env_vars`, so the Render service's secrets are never read into or printed in CI
logs.

### SSH key and paths

- Use a **deploy-only SSH key**: a dedicated key pair for the deploy user, used for nothing else,
  limited to the deploy directories.
- Keep the staging directories (`${SSH_REMOTE_TEMP_DIR}-*`) and the kept releases
  (`${SSH_REMOTE_DIR}_old_*`) **outside the web root**, so neither is ever served.

### Cache

The Tent proxy cache holds `public` responses and per-caller `user-scoped` responses, keyed by
the hashed access token (see [architecture/caching.md](../architecture/caching.md)). Resetting the
cache folder on deploy is safe: entries repopulate on the next reads.
