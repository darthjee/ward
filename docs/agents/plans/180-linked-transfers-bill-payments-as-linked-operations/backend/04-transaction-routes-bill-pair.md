# Bill-pair rules on the transaction routes

These changes build on #184's routing in `TransactionService` and its `TransferPairWriter`. A row
is a **bill pair** when `isPaymentGenerated(owner, row.id)` is true and `row.transferId !== null`.
Rows that are only payment-generated (the charge) or only transferred (manual transfers) keep
their current behaviour.

Both new checks are **pre-checks in `TransactionService`**, made before either writer opens its
DB transaction. They are safe outside the locks (see *Pre-checks outside the locks are safe* in
[backend.md](../backend.md)). This avoids reordering the lock-time assertions in two writers
(`TransactionWriter.#lockUpTo` and `TransferPairWriter.#lockSides` both check archived first).

## DELETE

In `TransactionService.delete()`:

1. `#ledgerAccount` (404), as today.
2. `#findTransaction` (404).
3. If `row.transferId !== null` and `isPaymentGenerated(owner, row.id)`, throw
   `billPaymentTransaction()` (409 `BILL_PAYMENT_TRANSACTION`).
4. Otherwise `TransactionWriter.delete`, unchanged. It still hands a linked manual-transfer row to
   `TransferPairWriter.delete`.

Notes:

- The `ADMIN` guard still answers 403 for `user` before anything runs.
- The new 409 therefore wins over `ACCOUNT_ARCHIVED`, `TRANSACTION_CLEARED` and
  `TRANSFER_COUNTERPART_CLEARED`, as the issue requires.
- The charge row (`transferId === null`) keeps today's admin delete. Its FK goes `NULL`.
- Optional defence in depth: `TransferPairWriter.#deletePair` may re-check payment-generated under
  the locks and throw the same 409. It is not required for correctness.

## PATCH

**Check order** 404 → 400 → 403 → 409. In `TransactionService.update()`:

1. `#ledgerAccount` and `#findTransaction` (404), as today.
2. Build the edit: `linkedEdit` for a linked row, `parseAmountInput` / `editOf` otherwise (400s).
   Hoist the plain-row amount parse above the routing so both paths produce their edit first.
3. Run `isPaymentGenerated(owner, row.id)` and `assertMayEdit(owner, paymentGenerated)` (403).
4. Route to `TransferPairWriter.update` or `TransactionWriter.update`, as today.

Notes:

- Leave the in-writer `assertMayEdit` calls in place. They are then redundant but harmless, and
  the writers still need `paymentGenerated` for the response.
- This applies to every row, not only bill pairs. See the check-order note in backend.md.

**Mirrored amount** on a bill pair uses #184's path unchanged:

- the other side is set to −X;
- a sign flip returns 400 (`linkedEdit`);
- `TRANSACTION_CLEARED` for the edited row;
- `TRANSFER_COUNTERPART_CLEARED` for the other side;
- `ACCOUNT_ARCHIVED` if either account is archived.

**`bank_bill_payments.amount` sync**, in `TransferPairWriter.#mirror`:

- Do it after the counterpart save, in the same DB transaction (lock order step 5).
- `#mirror` already returns early when the amount is unchanged, so an unchanged amount never
  touches the bill payment.
- Find the bill payment by `payment_transaction_id = edited.id OR withdrawal_transaction_id =
  edited.id`. A manual transfer finds none and nothing happens.
- Set its `amount` to the positive magnitude (`abs(amount)`).
- Never touch the charge row or `paid_on`.
- Inject the `BillPayment` repository into `TransferPairWriter`, or add a small
  `BillPaymentAmountSync` helper that takes the `manager`.

**`date`, `description` and `notes`**: independent per side (`#updateSide`). `paid_on` is not
changed.

## Specs

`transaction.service.spec.ts` and the `TransferPairWriter` specs.

**DELETE**:

- On the payment side and on the withdrawal side: 409 `BILL_PAYMENT_TRANSACTION`, with nothing
  deleted.
- The 409 wins over archived (either account) and over cleared (either side).
- A charge delete still works.
- Manual-transfer and plain rows are unaffected (regression).

**PATCH**:

- Mirrored amount from either side updates the counterpart and `bank_bill_payments.amount`.
- It never updates the charge or `paid_on`.
- An unchanged amount does not touch the bill payment.
- A manual-transfer mirror touches no bill payment.
- A `user` gets 403 (edge case 5), including:
  - on an archived account (403 before 409);
  - on a bill pair whose **counterpart** account is archived (was 409 through `#lockSides`);
  - on a plain payment-generated row of an archived account (was 409 through
    `TransactionWriter`).
- A sign flip by a `user` is still 400 (400 before 403).
- The counterpart-cleared 409 (edge case 3) and the archived 409 (edge case 4) apply for `admin`.
- Date and description edits on one side are independent.

## Files to Change

- `backend/src/bank/transaction.service.ts`:
  - the bill-pair pre-check in `delete()`;
  - the 403 pre-check in `update()`, with the amount parse hoisted above the routing.
- `backend/src/bank/transfer-pair.writer.ts`: the `bank_bill_payments.amount` sync in `#mirror`.
  Optionally, the defensive bill-pair check in `#deletePair`.
- `backend/src/bank/payment-generated.query.ts`: reuse `isPaymentGenerated`. Add a small
  `findBillPaymentByTransaction(manager, id)` helper here, or in a bill-payment helper, if no
  lookup exists.
- `backend/src/bank/tests/transaction.service.spec.ts`: the cases above.
- The `TransferPairWriter` spec: the amount sync cases.
- `backend/src/bank/tests/support/in-memory-payment-generated.query.ts`: support the lookup used
  by the fakes.
