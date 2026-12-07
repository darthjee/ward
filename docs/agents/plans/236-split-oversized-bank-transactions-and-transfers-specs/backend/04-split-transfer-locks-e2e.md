# Split transfer-locks.e2e-spec.ts

`transfer-locks.e2e-spec.ts` is 318 lines with 14 `it`.

**Header (lines 1–46):**
- types `SideName`, `State`, `Leg`, `Pair`
- constants `STATEMENT_DATE`, `BALANCES`, `FLIPPED`, `CHANGED`, `MIRRORED`, `OTHER`, `SIDES`
- `errorBody`, `COUNTERPART_CLEARED`

**Structure:** `describe('transfer locks (e2e)')` contains:
- `describe.each(CONTEXTS)`, with the closure `patch`, `remove`, `ledger`, `balanceOf`,
  `transfer(states)`, `reconcile(leg, balance, state)`, `expectUntouched`. Nested blocks:
  - PATCH: 6 it
  - the lock matrix: 5 it
  - DELETE: 3 it
  - unlinked rows: 1 it
- `organization roles`: 1 it

1. **New support file `support/transfer-locks-e2e.ts` (~120 lines):**
   - the types and constants above, plus `errorBody` and `COUNTERPART_CLEARED`. Reuse
     `STATEMENT_DATE`/`RowState` from `support/lock-states-e2e.ts` (step 03) instead of
     redefining them.
   - `export function transferLockE2e(getApp, getRepos, orgId)`, which returns
     `{ api, patch, remove, ledger, balanceOf, transfer(states), expectUntouched, rowOf, transferOf }`.
     `reconcile` uses `reconcileRow` from `lock-states-e2e.ts`; `patch`/`remove` use
     `transactionRequests`.
2. **Split:**
   - Keep `transfer-locks.e2e-spec.ts` for PATCH and the lock matrix (~175 lines).
   - New `transfer-locks.delete.e2e-spec.ts` takes DELETE, unlinked rows and organization
     roles (~120 lines).

## Files to Change
- `backend/src/bank/tests/support/transfer-locks-e2e.ts`: new
- `backend/src/bank/tests/transfer-locks.e2e-spec.ts`: reduced
- `backend/src/bank/tests/transfer-locks.delete.e2e-spec.ts`: new
