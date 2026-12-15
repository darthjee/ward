# Guard the base file

In `.claude/scripts/check_infra.sh`, before the `docker-compose config --quiet` call, add a text check that prints an error to stderr and exits 1 when the base file publishes ports:

```bash
if grep -nE '^[[:space:]]*ports[[:space:]]*:' docker-compose.yml; then
  echo "docker-compose.yml must not publish host ports; add them to docker-compose.ports.yml" >&2
  exit 1
fi
```

Keep the `grep` inside the `if`, because the script runs with `set -e` and `grep` returns 1 when there is no match. The pattern matches the seven current blocks and nothing in the cleaned file.

## Files to Change
- `.claude/scripts/check_infra.sh` — add the guard
