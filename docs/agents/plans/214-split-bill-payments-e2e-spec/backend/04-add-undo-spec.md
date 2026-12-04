# Add undo and provider-bills spec

Create `bill-payments.undo.e2e-spec.ts` with top-level title `bill payments - undo and provider bills (e2e)`. Inside `describe.each(CONTEXTS)`, copy in:

- `describe('undo')`, original lines 372–485, keeping the nested `describe('archived accounts')`
- `describe('per provider bill')`, lines 487–617

Module scope and setup:

- The same six `jest.mock` lines.
- Its own `let app` / `let repos` with `beforeAll` / `afterAll`.
- Imports: only what these blocks use. That likely means `BOB`, `NOT_FOUND_BODY`, `withoutTimestamp`, `ACCOUNT_NOT_FOUND` (per provider bill), `calendarRow`, `archive`/`unarchive`, `billOf`, `recurringOf` and `ledgerOf`. No `ownerKeysIn`, `todayUtc`, `addDays` or `beforeNextTransaction`.

Rewrite helper calls as in step 03.

## Files to Change

- `backend/src/bank/tests/bill-payments.undo.e2e-spec.ts`: new
