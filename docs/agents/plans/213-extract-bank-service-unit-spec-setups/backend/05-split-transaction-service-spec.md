# Split transaction.service.spec.ts
Replace `backend/src/bank/tests/transaction.service.spec.ts` with three files. Each wraps its blocks in `describe('TransactionService', ...)` and imports from `./support/transaction-service-setup.js`.

Convert the call sites:
- `setup()` becomes `setupTransactionService()`.
- `setup(a, s, { statements })` becomes `setupTransactionService({ account: a, stored: s, statements })`.
- Explicit `null` calls keep passing `null` for the same key: `stored: null` at L297, 446, 500 and 695, and `account: null` at L245 and 853.

| New file | Describe blocks | its |
|---|---|---|
| `transaction.service.write.spec.ts` | `create`, `update`, `update under the reconciliation locks`, `delete`, plus local `createDto` and the `mysqlError` import | 48 |
| `transaction.service.linked-transfer.spec.ts` | `update of a linked transfer row: amount rules`, `update of a linked transfer`, `delete of a linked transfer`, plus the `buildTransferPair` import | 12 |
| `transaction.service.ledger.spec.ts` | `ledger` | 8 |

The total is 68. Delete the original file. Do not edit or relax any assertion.

## Files to Change
- `backend/src/bank/tests/transaction.service.spec.ts` — delete
- `backend/src/bank/tests/transaction.service.write.spec.ts` — new
- `backend/src/bank/tests/transaction.service.linked-transfer.spec.ts` — new
- `backend/src/bank/tests/transaction.service.ledger.spec.ts` — new
