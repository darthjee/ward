# Add tests, compose service and CI job

Plain bash tests with stubbed `gh` and a local bare repository as `origin` (no registry: Ward waits on none). Add the `scripts_tests` compose service (repository mounted read-only, no ports) and the `scripts_tests` CircleCI job, with the all-tags filter, listed in the `requires` of every tag-only deploy job that lists the other test jobs. The image must provide bash and git (check `darthjee/circleci_node:0.2.1`).

## Files to Change
- `scripts/tests/release_test.sh` (and parts under `scripts/tests/release/` if it gets large).
- `docker-compose.yml` — `scripts_tests` service.
- `.circleci/config.yml` — `scripts_tests` job.
