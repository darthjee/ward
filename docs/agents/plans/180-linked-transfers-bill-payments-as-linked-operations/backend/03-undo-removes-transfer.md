# Undo removes the transfer row

Extend `BillPaymentWriter.remove()` and the undo lock helpers.

**Lock**, following the shared order in [backend.md](../backend.md):

- After `lockPaymentAccounts` and the statement locks, and **before** `lockTransactions`, read the
  transfer id from the payment or withdrawal row.
  - Read it from whichever of the two still exists.
  - Both rows carry the same `transferId`.
  - A plain read inside the write transaction is fine here, unlike `TransferPairWriter`, which
    pre-reads outside it for REPEATABLE READ reasons. A bill pair's `transfer_id` never changes
    (#181 refuses unlinking payment-generated rows). Say so in a code comment.
- Lock that `bank_transfers` row `FOR UPDATE`.
  - This serializes undo against #184's mirrored edit (edge case 6).
- Pre-check reads in `undoPayment()` need no transfer lock. Keep them as plain reads.

**Checks are unchanged**:

- 409 `TRANSACTION_CLEARED` when any of the three rows is cleared. Do not use
  `TRANSFER_COUNTERPART_CLEARED` here.
- 409 `ACCOUNT_ARCHIVED`.

**Delete order**, in one DB transaction:

1. the transactions (payment, withdrawal, charge);
2. the `bank_transfers` row, because the FK is `ON DELETE RESTRICT`;
3. the `bank_bill_payments` row.

**Unlinked payments**: pre-backfill leftovers with a missing side or a non-mirrored amount (edge
cases 1 and 2) have no transfer.

- Undo skips the transfer lock and the transfer delete.
- Undo otherwise behaves as today.

**Specs**:

- **Unit** (`bill-payment.writer.spec.ts`):
  - undo deletes the transfer row after the transactions;
  - undo on an unlinked payment still works;
  - the cleared and archived 409s are unchanged.
- **Integration** (`database/tests/integration/bill-payments.integration-spec.ts`):
  - undo on a linked payment succeeds against real MySQL, so RESTRICT is honoured by the order;
  - an undo racing a mirrored edit serializes on the transfer lock, or maps to
    `CONCURRENT_UPDATE`.

## Files to Change

- `backend/src/bank/bill-payment.writer.ts` (`remove()`): delete the transfer row between the
  transactions and the bill payment.
- `backend/src/bank/bill-payment-undo-locks.ts`: add the transfer-row `FOR UPDATE` between the
  statement and transaction locks. `lockPaymentRows` currently does both, so split it or pass a
  callback. Reuse `lockTransfer` from `transfer-locks.ts`.
- `backend/src/bank/tests/bill-payment.writer.spec.ts`: the undo cases.
- `backend/src/database/tests/integration/bill-payments.integration-spec.ts`: the RESTRICT and
  race cases.
