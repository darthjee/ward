# Body and response regression specs
No production code change: `TransactionsController` takes bodies only through `@StrictBody()`,
and `transaction-response.ts` maps fields explicitly. Pin both behaviours.

- `backend/src/bank/tests/transaction-locks.e2e-spec.ts`, `describe('mass assignment')`: extend
  the `it.each` table with `{ transfer_id: 1 }` and `{ transfer: { id: 1 } }` so POST and PATCH
  both answer 400; assert the row's `transferId` stays `null` (as done for `reconciliationId`).
  `reconciliation_id` is already covered there — no new case needed for it.
- `backend/src/bank/tests/transaction-dtos.spec.ts`: add `transfer_id` and `reconciliation_id`
  rows to the Create DTO unknown-field `it.each`, and add an unknown-field rejection case for the
  Update DTO covering both (it currently has none).
- `backend/src/bank/tests/transaction-response.spec.ts`: build a transaction with
  `transferId: 5` and assert `serializeTransaction(...)` (and the ledger row serializer, if
  covered in that spec) has no `transfer_id` nor `transfer` property.

## Files to Change
- `backend/src/bank/tests/transaction-locks.e2e-spec.ts` — `transfer_id` mass-assignment rows.
- `backend/src/bank/tests/transaction-dtos.spec.ts` — DTO unknown-field rows.
- `backend/src/bank/tests/transaction-response.spec.ts` — no-leak assertion.
