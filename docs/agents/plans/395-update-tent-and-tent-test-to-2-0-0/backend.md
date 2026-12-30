# backend Plan: Update tent and tent-test to 2.0.0

Main plan: [plan.md](plan.md)

## Shared contracts
`CacheStalenessMiddleware` is removed from the proxy rules.

## Implementation Steps

### Step 1 — Update the comment
Update the comment on `PUBLIC_MAX_AGE_SECONDS`, which says it must stay in sync with the proxy's
`CacheStalenessMiddleware`. No behaviour change.

## Files to Change
- `backend/src/core/cache/cache-class.ts` — comment only
