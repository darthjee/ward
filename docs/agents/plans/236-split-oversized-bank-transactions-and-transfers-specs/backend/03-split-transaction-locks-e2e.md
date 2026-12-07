# Add shared lock-state support and split transaction-locks.e2e-spec.ts

`transaction-locks.e2e-spec.ts` is 330 lines with 19 `it`. Its structure is
`describe('transaction reconciliation locks (e2e)')` → `describe.each(CONTEXTS)`.

**Shared closure:** `api`, `path`, `patch`, `remove`, `seed(state)`, `rowOf`.

**Nested blocks:**
- lock matrix: 5 it
- deleting a ticked row: 1 it
- moving a ticked row (auto-untick): 2 it
- check order: 3 it; includes an `addPayment` helper
- the reconciliation of a created or edited row: 3 it
- mass assignment: 1 it
- concurrent requests: 3 it
- under the locks: 2 it; includes an inline deadlock injection on `manager.transaction`

This spec shares its lock logic with `transfer-locks.e2e-spec.ts`:
- the same "move a row to uncleared/ticked/cleared via the API" step (open a statement,
  tick, finish);
- the `'2026-01-31'` statement date;
- per-context `patch`/`remove` on `.../transactions/:id.json`.

1. **New support file `support/lock-states-e2e.ts` (~45 lines):**
   - `export type RowState = 'uncleared' | 'ticked' | 'cleared'`
   - `export const STATEMENT_DATE = '2026-01-31'`
   - `export async function reconcileRow(client: ReconciliationClient, accountId: number, id: number, balance: string, state: RowState): Promise<number | null>`.
     Returns null when uncleared. Built on `reconciliationClient` from
     `support/reconciliation-e2e.ts`.
   - `export function transactionRequests(app: INestApplication, base: string)` returns
     `{ path(accountId, id), patch(accountId, id, body, user = ALICE), remove(accountId, id, user = ALICE) }`.
   - optionally `export function failNextTransaction(app: INestApplication, code: string): void`
     for the deadlock injection
2. **New support file `support/transaction-locks-e2e.ts` (~70 lines):**
   - `STATEMENT_BALANCE`
   - `export function transactionLockE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos, orgId: number | null)`,
     which returns `{ api, patch, remove, seed(state), rowOf, addPayment(accountId, transactionId) }`.
     It reads app/repos lazily, as `accountantE2e` does.
3. **Split:**
   - Keep `transaction-locks.e2e-spec.ts` for the lock matrix, deleting a ticked row,
     moving a ticked row and check order (~200 lines).
   - New `transaction-locks.concurrency.e2e-spec.ts` takes the reconciliation of a
     created/edited row, mass assignment, concurrent requests and under the locks
     (~165 lines).
   - Both repeat `describe.each(CONTEXTS)` and build the closure through
     `transactionLockE2e`. Keep the original file name, because
     `reconciliation-lifecycle.e2e-spec.ts:147` refers to it in a comment.

## Files to Change
- `backend/src/bank/tests/support/lock-states-e2e.ts`: new; shared row-state
  reconciliation and transaction request helpers
- `backend/src/bank/tests/support/transaction-locks-e2e.ts`: new; per-context closure
  factory
- `backend/src/bank/tests/transaction-locks.e2e-spec.ts`: reduced
- `backend/src/bank/tests/transaction-locks.concurrency.e2e-spec.ts`: new
