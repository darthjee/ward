# Update references to the old path

Point the docs and agent definitions that mention `core/tests` at the new location. No Dockerfile, CircleCI, compose or Jest config references the old path.

## Files to Change
- `docs/agents/architecture/caching.md`:
  - Line ~50: `backend/src/core/tests/cache/cache-policy.coverage.spec.ts` becomes `backend/tests/core/cache/cache-policy.coverage.spec.ts`.
- `docs/agents/modules/auth/organizations.md`:
  - Line ~182: `core/tests/owner/min-org-role.coverage.spec.ts` becomes `tests/core/owner/min-org-role.coverage.spec.ts`.
  - Line ~186: `core/tests/support/route-discovery.ts` becomes `tests/core/support/route-discovery.ts`.
- `.claude/agents/backend.md`:
  - Tests section (~line 150) and the spec-location bullets above it: list `core` as moved to `tests/core/<group>/`, alongside `health`.
  - Drop the `src/core/tests/<group>/` example.
- `.github/agents/backend.agent.md`:
  - ~Line 142: replace `src/core/tests/` and the stale `src/health/tests/` with `tests/core/` and `tests/health/`.
