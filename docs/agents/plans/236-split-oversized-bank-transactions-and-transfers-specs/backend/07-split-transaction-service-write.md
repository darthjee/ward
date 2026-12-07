# Split transaction.service.write.spec.ts

`transaction.service.write.spec.ts` is 488 lines with 50 `it`. `createDto` is defined at
line 14, and everything goes through `setupTransactionService` from
`support/transaction-service-setup.ts`.

**Structure:** `describe('TransactionService')` contains:
- `create`: 10 it
- `update`: 18 it, with nested blocks
  - `on a sent provider-expense charge`
  - `on a payment-generated transaction`
- `update under the reconciliation locks`: 14 it, using
  `FINISHED`/`OPEN`/`clearedRow`/`tickedRow`
- `delete`: 8 it

No new support file is needed.

1. Keep `transaction.service.write.spec.ts` for `create` and `delete` (~185 lines).
2. Move `update` to new `transaction.service.update.spec.ts` (~205 lines). Copy
   `createDto` only if `update` uses it.
3. Move `update under the reconciliation locks` to new
   `transaction.service.update-locks.spec.ts` (~140 lines). The
   `Object.assign(new BillPayment(), { id: 1, sourceAccountId: 1, chargeTransactionId: 5 })`
   push repeats 4×. A file-local helper may replace it, as long as each test still
   pushes a fresh instance.
4. Each file keeps the outer `describe('TransactionService', …)` so the reported test
   names do not change.

## Files to Change
- `backend/src/bank/tests/transaction.service.write.spec.ts`: reduced to create/delete
- `backend/src/bank/tests/transaction.service.update.spec.ts`: new
- `backend/src/bank/tests/transaction.service.update-locks.spec.ts`: new
