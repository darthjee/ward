# Infra Plan: Dev stack: don't publish host ports when running tests

Main plan: [plan.md](plan.md)

## Overview
Split the host-port mappings out of the base Compose file, so tests bind no host port and do not touch the dev database container.

## Context
- The base file has seven `ports:` blocks: `ward_mysql`, `ward_app`, `ward_prod_app`, `ward_fe`, `ward_proxy`, `ward_navi` and `ward_phpmyadmin`.
- `ward_tests` reaches `ward_mysql` by two routes: its own `links`, and `base_build` (in its `depends_on`), which inherits the link from the `base` anchor. Both must go.
- The unit and e2e specs use fakes, and the integration suite uses `ward_mysql_test`, so no spec needs the dev database.
- Majora's `docker-compose.ports.yml` (darthjee/majora#1724) is the reference.

## Steps

- [01 — Split the port mappings](infra/01-split-port-mappings.md)
- [02 — Detach the tests from the dev database](infra/02-detach-tests-from-dev-database.md)
- [03 — Guard the base file](infra/03-guard-base-file.md)
- [04 — Update the documentation](infra/04-update-documentation.md)

## CI Checks
No CI job covers these files. Verify locally, from the repository root:

- `docker-compose config ward_tests` lists only `base_build`, `ward_mysql_test` and `ward_tests`, with no `published:` line.
- `WARD_MYSQL_HOST_PORT=3307 docker-compose -f docker-compose.yml -f docker-compose.ports.yml config ward_proxy` shows `ward_mysql` with target 3306 and published 3307, and `host_ip: 127.0.0.1` on every port.
- With host port 3306 in use, `docker-compose run --rm ward_tests yarn test` and `docker-compose run --rm ward_tests yarn test:integration` pass.
- With `make dev-up` running, the `ward_mysql` container ID (`docker inspect -f '{{.Id}}' ward_mysql`) is the same before and after a `ward_tests` run.
- `make dev-up` serves ports 3000, 3030 and 3010 on `127.0.0.1`.
- `.claude/scripts/check_infra.sh` fails at the guard when a `ports:` entry is temporarily added to the base file.

## Notes
- The Compose change in steps 1 and 2 was tried on a scratch copy with `docker-compose config` (Compose 2.40.0): the first two checks above gave the expected output. No container was started.
- `docker-compose config --quiet` without a service name fails when `.env.prod` is missing. That is existing behaviour: the guard must run before it, and the script can still fail there on such a machine.
- `ward_app` and `ward_prod_app` both map host port 3030, as they do today, so they cannot run together with the ports file.
- Step 4 touches files owned by the `architect` and `cache` agents (root docs, `docs/agents/`, `cache-warmer.md`). They are only wording changes that follow from this work, so they stay in this plan; the coordinator may apply that step itself.
- `.circleci/config.yml`, production configuration and application code do not change.
