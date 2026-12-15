# Issue: Dev stack: don't publish host ports when running tests

## Description

Move the dev stack's host-port mappings out of `docker-compose.yml` into an opt-in `docker-compose.ports.yml`, so tests never bind host ports and can run alongside other projects. This is the approach Majora already uses (darthjee/majora#1724).

## Problem

A host port can only be bound once. The base `docker-compose.yml` publishes host ports for `ward_mysql` (`$WARD_MYSQL_PORT`), `ward_app` and `ward_prod_app` (3030), `ward_fe` (3010), `ward_proxy` (3000), `ward_navi` (3100) and `ward_phpmyadmin` (3050).

`docker-compose run` does not publish the ports of the service it runs, but it does publish those of the dependencies it starts. `ward_tests` links to `ward_mysql`, so running the backend tests binds port 3306 and fails when another project's container or a local MySQL already uses it. `make dev` and `make setup` run `ward_app`, so they bind both the MySQL and phpMyAdmin ports.

All mappings also bind to `0.0.0.0`, which exposes the dev services, including the database and phpMyAdmin, to the LAN.

## Expected Behavior

- `docker-compose.yml` has no `ports:` entries.
- `docker-compose run --rm ward_tests ...` does not start `ward_mysql`, and does not recreate it when `make dev-up` is running.
- With host port 3306 already in use, `docker-compose run --rm ward_tests yarn test` and `yarn test:integration` start and run normally.
- `.claude/scripts/check_infra.sh` fails if a `ports:` entry is added back to the base file.
- `make dev-up` serves the proxy on 3000, the backend on 3030 and the frontend on 3010, reachable only from `127.0.0.1`.
- Changing `WARD_MYSQL_HOST_PORT` changes only the host-side MySQL port.

## Solution

Apply the approach already used in Majora (darthjee/majora#1724): keep host-port mappings out of the base file and put them in a separate, opt-in file.

- Remove every `ports:` entry from `docker-compose.yml`. Containers keep talking to each other over the Compose network by service name or link alias plus container port (e.g. `mysql:3306`).
- Add `docker-compose.ports.yml` with only the port mappings of the seven services above, all bound to `127.0.0.1`, keeping the current port numbers. Compose does not load this file automatically (unlike `docker-compose.override.yml`).
- Make `make dev-up` load both files: `docker-compose -f docker-compose.yml -f docker-compose.ports.yml up ...`.
- Leave `make tests`, `make dev`, `make setup` and the `docker-compose run` commands on the base file, so they bind no host port.
- Add `WARD_MYSQL_HOST_PORT` (default `3306`) for the host-side MySQL port, and document it in `.env.dev.sample`. `WARD_MYSQL_PORT` then means only the in-network port used by the backend, and must stay `3306` in the dev stack.
- Stop `ward_tests` from starting the dev database: remove its `ward_mysql:mysql` link, and set `links: []` on `base_build`, which `ward_tests` depends on and which inherits the same link from `base`. The specs do not need it: the integration suite uses `ward_mysql_test`, and CI runs the backend specs without the dev database.
- Add a guard to `.claude/scripts/check_infra.sh` that fails when the base `docker-compose.yml` has a `ports:` entry. Use a plain text check, placed before the existing `docker-compose config` call: that call fails when `.env.prod` is missing, so Majora's guard, which parses its output, would not work here.

### Edge cases

- **Base-file commands while `make dev-up` is running.** Compose sees a different configuration for `ward_mysql` and recreates it without its host port, restarting the database under the running app (reproduced with Compose 2.40.0). Removing the dev database from `ward_tests` avoids this for tests. `make dev` and `make setup` still need the database, so document the alternative for a running stack: `docker-compose exec ward_app <command>`, or `docker-compose run --rm --no-deps ward_app <command>`.
- **phpMyAdmin.** `make dev-up` starts it as a dependency of `ward_app`, so it stays available on port 3050.
- **Single services from the host.** Navi, or MySQL alone, needs both `-f` files.

### Alternatives considered

- **`docker-compose.override.yml`**: rejected, because Compose loads it automatically and tests would publish ports again.
- **Compose profiles**: rejected, because they enable whole services, not port mappings.
- **Configurable or random host ports in the base file**: rejected, because tests would still bind ports they do not need.

### Documentation to update

`README.md`, `AGENTS.md`, `.claude/agents/infra.md`, `.github/agents/infra.agent.md`, `docs/agents/folder-structure.md`, `docs/agents/environment-variables.md`, `docs/agents/architecture/infra.md`, `docs/agents/cache-warmer.md` (the Navi web UI on port 3100 needs the ports file) and any other page that describes the published ports.

### Backward compatibility

- A plain `docker-compose up` no longer publishes ports; use `make dev-up` or pass both files.
- Anyone who changed `WARD_MYSQL_PORT` in `.env` to avoid a clash must set it back to `3306` and use `WARD_MYSQL_HOST_PORT` instead.
- Services are no longer reachable from other devices on the LAN.

### Out of scope

- A `make stack-up` target (background stack without host ports) and a `make tests-fast` target, which Majora has. Nothing in Ward needs them today.
- CircleCI, production and deployment configuration.

## Benefits

- Tests run even when other projects or a local MySQL use the same host ports.
- Running tests no longer touches the dev database container.
- Dev services are no longer exposed to the LAN.
