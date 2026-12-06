# Proxy Plan: Organize backend/src/core into sub-folders

Main plan: [plan.md](plan.md)

## Shared contracts

`backend/src/core/cache-class.ts` moves to `backend/src/core/cache/cache-class.ts` (name unchanged, constant `PUBLIC_MAX_AGE_SECONDS` unchanged).

## Implementation Steps

### Step 1 — Update the comment path
In both `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php` (line ~45), change the comment `backend/src/core/cache-class.ts` to `backend/src/core/cache/cache-class.ts`. Comment-only change; no behavior or test impact. Keep the two files identical.

## Files to Change
- `proxy/dev_configuration/rules/backend.php` — comment path
- `proxy/prod_configuration/rules/backend.php` — comment path

## Notes
- No proxy tests need to change; if the proxy test suite is cheap to run via `docker-compose run`, run it once to confirm.
