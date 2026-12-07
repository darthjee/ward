# Split transactions.e2e-spec.ts

`transactions.e2e-spec.ts` is 362 lines with 16 `it`. It has one top-level
`describe('bank transaction routes (e2e)')`.

- **Header (lines 1–57):** jest.mocks, `DAY_MS`, `isoDay`, `TRANSACTION_ROUTES`,
  `transactionPath`, `newAccount`.
- **Blocks:**
  - `create, edit and delete`: lines 58–160, 6 it.
  - `uniform 404`: lines 162–210, 3 it. Uses `describe.each(TRANSACTION_ROUTES)` ×
    `NOT_FOUND_CASES`.
  - `ledger envelope`: lines 212–361, 7 it.

1. **New support file `support/transactions-e2e.ts` (~35 lines, with JSDoc):**
   - `export const DAY_MS`
   - `export const isoDay = (offsetDays: number): string`
   - `export function transactionPath(prefix: string, accountId: number | string, transactionId?: number | string): string`
   - optionally `export const newTransactionAccount = (getApp: () => INestApplication) => (orgId?: number | null, fields?: object): Promise<number>`,
     replacing the local `newAccount`
2. **Split:**
   - Keep `transactions.e2e-spec.ts` for `create, edit and delete` (~150 lines).
   - `transactions.not-found.e2e-spec.ts` takes `uniform 404`, plus `TRANSACTION_ROUTES`
     and its key type, which only this block uses (~90 lines).
   - `transactions.ledger.e2e-spec.ts` takes `ledger envelope` (~185 lines).
3. Each file keeps the same outer `describe` title and the full jest.mock block.

**Watch out:** the `ledger envelope` block seeds 120 rows in `beforeAll`, and its tests
depend on order. The final caching test POSTs to the shared account after the
120-count assertions. Keep that block whole, in one file, in its current order.

## Files to Change
- `backend/src/bank/tests/support/transactions-e2e.ts`: new; shared constants and path
  helper
- `backend/src/bank/tests/transactions.e2e-spec.ts`: reduced to create/edit/delete
- `backend/src/bank/tests/transactions.not-found.e2e-spec.ts`: new
- `backend/src/bank/tests/transactions.ledger.e2e-spec.ts`: new
