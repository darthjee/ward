# Update the documentation

Describe the two-file setup and its consequences. Put the full explanation in `docs/agents/architecture/infra.md` and keep the other pages short, linking to it where useful.

The explanation covers:

- The base file publishes nothing; `docker-compose.ports.yml` is opt-in and loaded by `make dev-up`. A plain `docker-compose up` publishes no ports.
- All mappings are bound to `127.0.0.1`, so the services are not reachable from the LAN.
- `WARD_MYSQL_HOST_PORT` is the host-side port. `WARD_MYSQL_PORT` is the in-network port and stays `3306` in the dev stack; anyone who changed it to avoid a clash must set it back.
- While `make dev-up` is running, `make dev`, `make setup` and `docker-compose run ward_app ...` recreate `ward_mysql` without its host port and restart the database. Use `docker-compose exec ward_app <command>` or `docker-compose run --rm --no-deps ward_app <command>` instead. `ward_tests` is not affected.
- Starting a single service with its port needs both files, for example `docker-compose -f docker-compose.yml -f docker-compose.ports.yml up ward_navi`.

## Files to Change
- `docs/agents/architecture/infra.md` — new section with the explanation above; in "Integration test database", remove "(alongside the dev `mysql` link)"
- `docs/agents/environment-variables.md` — `WARD_MYSQL_PORT` row: the in-network meaning in dev; document `WARD_MYSQL_HOST_PORT` as dev-only; `NAVI_PORT` row: the `3100` mapping now comes from `docker-compose.ports.yml`
- `docs/agents/cache-warmer.md` — "Local testing": use the two-file command, needed for the web UI on port 3100
- `docs/agents/folder-structure.md` — add a `docker-compose.ports.yml` row
- `docs/agents/contributing.md` — add `docker-compose.ports.yml` to the infra row of the CI Checks table
- `README.md` — project structure entry; "Running the Application": localhost-only ports and `WARD_MYSQL_HOST_PORT`; "Development Shells": the running-stack alternative
- `AGENTS.md` — Development section: ports are published only by `make dev-up`, and the running-stack alternative
- `.claude/agents/infra.md`, `.github/agents/infra.agent.md` — add the file to the scope list; say the table's ports are host ports from `docker-compose.ports.yml`; `ward_mysql` port is `WARD_MYSQL_HOST_PORT` (default 3306); add the rule that the base file must have no `ports:`
- `.claude/agents/architect.md`, `.github/agents/architect.agent.md` — add the file to the `infra` scope row
- `.claude/agents/backend.md`, `.github/agents/backend.agent.md` — next to the migration commands, the alternative for a running stack
