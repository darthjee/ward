# Pay writes the transfer row and links the pair

In `BillPaymentWriter`, for a `paid` payment, inside the existing DB transaction (after
`#recheck`):

1. Insert one `Transfer` row through the transaction's `manager`. It has no owner and no other
   columns.
2. Set `transferId` to the new id on the **payment (+)** and the **withdrawal (−)** before they
   are saved by `#entryWriter`.
3. Leave the **charge** with `transferId = null`. It stays tied to the payment only by
   `charge_transaction_id`.

**Skipped payments**: create no transfer row.

The transfer row is created before the two transactions, so the FK is satisfied. If any later
write fails, the transaction rolls back and no orphan transfer row is left.

**Unit specs** (`bill-payment.writer.spec.ts`):

- Pay creates exactly one transfer row and links the payment and withdrawal to it.
- The charge has `transferId === null`, both with `recordCharge` true and false (edge case 7).
- Skip creates no transfer.
- A failure after the transfer insert rolls back, using the existing all-or-nothing pattern.
- A `provider_expense` source is accepted.

## Files to Change

- `backend/src/bank/bill-payment.writer.ts`:
  - create the `Transfer` in `#write` or `#entryWriter`;
  - pass `transferId` to the payment and withdrawal rows.
- `backend/src/bank/tests/bill-payment.writer.spec.ts`: the new cases above.
- `backend/src/bank/tests/support/in-memory-bank-repos.ts`: make sure the in-memory `transfers`
  repo is reachable through the fake `manager` the writer uses, if it is not already.
