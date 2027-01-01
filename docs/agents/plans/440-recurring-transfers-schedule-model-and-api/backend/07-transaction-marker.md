# Transaction marker

Add `schedule_id` to the `transfer` field of transactions, from the same batched query.

Relies on:

- [Transaction marker](../../../specs/recurring-transfers/api-ui.md#transaction-marker)
- [Generated pairs](../../../specs/recurring-transfers/lifecycle.md#generated-pairs)
- [Delete](../../../specs/recurring-transfers/lifecycle.md#delete)
- [API tests](../../../specs/recurring-transfers/testing.md#api)

## Files to Change

- `backend/src/bank/transfers/transfer-counterpart.query.ts`: `LEFT JOIN
  bank_transfer_occurrences` on `transfer_id` (unique, so no duplicate rows).
- `backend/src/bank/transfers/transfer-response.ts`: `schedule_id: number | null`.
- `backend/src/bank/transfers/transfer.writer.ts`: `schedule_id: null` on a new manual pair.
- `backend/tests/support/bank/in-memory/in-memory-transfer-counterpart.query.ts` and its callers.
- `backend/tests/bank/transfers/`, `transfer-links/`, `transactions/`: updated expectations;
  seeded generated pairs covering the marker, query count, mirrored edit, delete-both, unlink,
  ticked sides and reconciliation locks (the occurrence stays `generated`), and the marker gone
  after the schedule is deleted.
