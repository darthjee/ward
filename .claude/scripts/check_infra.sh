#!/usr/bin/env bash
set -euo pipefail
set -x

# No dedicated CI job or local lint/test command exists for infra changes — they're only
# verified via tag-triggered release jobs (see docs/agents/contributing.md's CI Checks table).
# This is a sanity check only, not a substitute for that.
# Host ports live only in docker-compose.ports.yml, so test runs bind none.
if grep -nE '^[[:space:]]*ports[[:space:]]*:' docker-compose.yml; then
  echo "docker-compose.yml must not publish host ports; add them to docker-compose.ports.yml" >&2
  exit 1
fi

docker-compose config --quiet
