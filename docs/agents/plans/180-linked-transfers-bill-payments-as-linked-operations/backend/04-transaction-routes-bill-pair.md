# Bill-pair rules on the transaction routes

These changes build on #184's pair-aware `TransactionWriter.update` / `delete`. A row is a **bill
pair** when `isPaymentGenerated(row)` is true and `row.transferId !== null`. Rows that are only
payment-generated (the charge) or only transferred (manual transfers) keep their current
behaviour.

## DELETE

- In `TransactionWriter.delete()`, after the row is found (404) and before the archived or cleared
  checks:
  - run the payment-generated lookup;
  - if the row is a bill pair, throw `billPaymentTransaction()` (409 `BILL_PAYMENT_TRANSACTION`).
- The `ADMIN` guard still answers 403 for `user` before anything runs.
- Reorder the existing checks so that the archived 409 comes after this check. Locking the
  account first is fine; only the order of the *assertions* matters.
- The charge row keeps today's admin delete. Its FK goes `NULL`.

## PATCH

- **Check order** 404 → 400 → 403 → 409:
  - Move `assertMayEdit` (the payment-generated 403) ahead of `assertNotArchived`.
  - Also move it ahead of #184's pair-rule 409s.
  - This applies to all rows, not only bill pairs. See the note in backend.md.
- **Mirrored amount** on a bill pair uses #184's path unchanged:
  - the other side is set to −X;
  - a sign flip returns 400;
  - `TRANSACTION_CLEARED` for the edited row;
  - `TRANSFER_COUNTERPART_CLEARED` for the other side;
  - `ACCOUNT_ARCHIVED` if either account is archived.
- **`bank_bill_payments.amount` sync**: when the amount actually changes on a bill pair, in the
  same DB transaction and after the transaction rows are written:
  - find the bill payment by
    `payment_transaction_id = row.id OR withdrawal_transaction_id = row.id`;
  - set its `amount` to the positive magnitude.
  - Never touch the charge row or `paid_on`.
- **`date`, `description` and `notes`**: independent per side (#184). `paid_on` is not changed.

## Specs (`transaction.service.spec.ts` / `transaction.writer` specs)

**DELETE**:

- On the payment side and on the withdrawal side: 409 `BILL_PAYMENT_TRANSACTION`, with nothing
  deleted.
- The 409 wins over archived and over cleared.
- A charge delete still works.
- Manual-transfer and plain rows are unaffected (regression).

**PATCH**:

- Mirrored amount from either side updates the counterpart and `bank_bill_payments.amount`.
- It never updates the charge or `paid_on`.
- An unchanged amount does not touch the bill payment.
- A `user` gets 403 (edge case 5), including on an archived account (403 before 409).
- The counterpart-cleared 409 (edge case 3) and the archived 409 (edge case 4) apply.
- Date and description edits on one side are independent.

## Files to Change

- `backend/src/bank/transaction.writer.ts`:
  - the bill-pair check in `delete()`;
  - the assertion reorder in `update()` and `delete()`;
  - the `bank_bill_payments.amount` sync on a mirrored amount.
- `backend/src/bank/transaction.service.ts`: only if #184 put the pair logic here instead of the
  writer. Keep the bill-pair rules next to the pair logic.
- `backend/src/bank/payment-generated.query.ts`: reuse `isPaymentGenerated`. Add a small
  `findBillPaymentByTransaction(manager, id)` helper here or in a bill-payment repository helper,
  if no lookup exists.
- `backend/src/bank/tests/transaction.service.spec.ts`: the cases above.
- `backend/src/bank/tests/support/in-memory-payment-generated.query.ts`: support the lookup used by
  the fakes.
