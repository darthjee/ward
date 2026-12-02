# Cache Plan: Linked transfers: link / unlink existing transactions

Main plan: [plan.md](plan.md)

## Shared contracts

Two new write routes, both `@CachePolicy(CacheClass.Never)` with class-level `InvalidatesOwner()`:
`POST` and `DELETE <base>/accounts/:accountId/transactions/:transactionId/transfer.json`. No new GET route.

## Implementation Steps

### Step 1 — Review cache classes (read-only)
After `backend` finishes, confirm both routes declare `CacheClass.Never`, respond with `X-Skip-Cache`,
and invalidate the owner prefix (so both ledgers and `accounts.json` reads are cleared). Confirm no
Navi change is needed (no new public GET). Report violations to the architect; do not edit backend code.

## Files to Change
- None expected (`navi/navi_config.yaml` unchanged).

## Notes
- Review-only; findings are fixed by `backend`.
