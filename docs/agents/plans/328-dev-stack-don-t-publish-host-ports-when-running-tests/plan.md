# Plan: Dev stack: don't publish host ports when running tests

Issue: [328-dev-stack-don-t-publish-host-ports-when-running-tests.md](../../issues/328-dev-stack-don-t-publish-host-ports-when-running-tests.md)

## Overview
Move every host-port mapping from `docker-compose.yml` to an opt-in `docker-compose.ports.yml` that only `make dev-up` loads, detach `ward_tests` from the dev database, guard the base file against new `ports:` entries, and update the documentation.

See [infra.md](infra.md) for the full plan.
