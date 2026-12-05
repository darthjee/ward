# Backend Plan: Linked transfers: bill payments as linked operations

Main plan: [plan.md](plan.md)

## Shared contracts

**Produced by this plan**:

- 409 `BILL_PAYMENT_TRANSACTION` ("Undo the payment from the bill instead") on `DELETE` of a
  linked bill-payment row (the payment or the withdrawal).
  - It is checked after 404 and the `ADMIN` guard's 403.
  - It is checked before `ACCOUNT_ARCHIVED` and `TRANSACTION_CLEARED`.
- A bill pair is serialized with `payment_generated: true` and #183's `transfer` object on both
  rows. The charge row is serialized with `transfer: null`.

**Relied on (merged)**:

- #183: the `transfer` field and its batched counterpart query (`TransferCounterpartQuery`).
- #184 (`TransferPairWriter`):
  - mirrored amount (`#mirror`);
  - sign-flip 400 (`linkedEdit` in `TransactionService`);
  - `TRANSFER_COUNTERPART_CLEARED`;
  - pair delete (`#deletePair`);
  - transfer-row `FOR UPDATE` (`lockTransfer` in `transfer-locks.ts`).
- #181 (`TransferLinkWriter`): link and unlink already refuse payment-generated rows.

**Lock order**, already the one #184 uses; undo adopts it:

1. accounts `FOR UPDATE`, ascending id (`lockPaymentAccounts` / `lockPairAccounts`);
2. open statements;
3. the `bank_transfers` row `FOR UPDATE` (`lockTransfer`);
4. transaction rows, ascending id;
5. `bank_bill_payments` (update or delete).

A deadlock still maps to 409 `CONCURRENT_UPDATE` through `mapDeadlock`.

## Context

All paths are under `backend/src/`.

- **Transfer model (#182)**:
  - `bank/entities/transfer.entity.ts` maps `bank_transfers` (`id`, timestamps, no owner).
  - `Transaction.transferId` is the FK, with `ON DELETE RESTRICT`.
- **Pay**: `bank/bill-payment.writer.ts` `record()`.
  - It runs `#recheck` (locks, `PayingAccountResolver`) and then `#write`.
  - `#entryWriter` saves the payment (+), the withdrawal (−) and an optional charge (−), all
    dated `paidOn`.
- **Undo**: `remove()`, wrapped in `mapDeadlock`.
  - Locks: `lockPaymentAccounts`, then `assertUndoable`, then `lockPaymentRows` (statements and
    transaction rows).
  - It then deletes the transactions and then the `BillPayment`.
  - `undoPayment()` in `bill-payment-undo.ts` runs the pre-checks.
- **Edit and delete**:
  - `bank/transaction.service.ts`:
    - `update()` runs `#ledgerAccount` (404) and `#findTransaction` (404).
    - It then routes a linked row (`transferId !== null`) to `TransferPairWriter.update` with
      `linkedEdit` (the 400s, including the sign flip), and any other row to
      `TransactionWriter.update`.
    - `delete()` runs `#ledgerAccount`, then `TransactionWriter.delete`.
  - `bank/transaction.writer.ts`:
    - `update()` checks in this order: account lock and archived; row lock; `isPaymentGenerated`
      and `assertMayEdit` (403); `assertEditAllowed`.
    - `delete()` → `#deleteSingle`: account lock and archived; row lock. A linked row throws
      `LinkedRowDetected` and is retried in `TransferPairWriter.delete`.
    - Neither path has a payment-generated check on delete.
  - `bank/transfer-pair.writer.ts`:
    - `#lockSides` checks both accounts for archived before `#write` runs `assertMayEdit`.
    - So today a `user` on an archived pair gets 409, not 403.
  - Payment-generated detection is `bank/payment-generated.query.ts` (`isPaymentGenerated`).
- **Error codes**: `core/error-codes.ts`. Conflict factories are in `bank/*-conflicts.ts`.

## Steps

- [01 — Add the `BILL_PAYMENT_TRANSACTION` error](backend/01-bill-payment-transaction-error.md)
- [02 — Pay writes the transfer row and links the pair](backend/02-pay-links-pair.md)
- [03 — Undo removes the transfer row](backend/03-undo-removes-transfer.md)
- [04 — Bill-pair rules on the transaction routes](backend/04-transaction-routes-bill-pair.md)
- [05 — Backfill migration](backend/05-backfill-migration.md)
- [06 — e2e coverage](backend/06-e2e.md)

## CI Checks

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes

- **Provider source**: manual transfers (#183) exclude `provider_expense` accounts. The bill
  writer bypasses that resolver entirely and creates the `Transfer` itself, so no exception flag is
  needed in #183's code. Do not route bill payments through the transfer-create writer.
- **`bank_bill_payments.amount` sign**: the stored amount is the positive magnitude. On a mirrored
  edit, store `abs(newAmount)`. The sign-flip 400 from #184 already guarantees the direction.
- **Check order on `PATCH`**: today `ACCOUNT_ARCHIVED` fires before the payment-generated 403, in
  both writers. The issue requires 404 → 400 → 403 → 409. Step 04 pre-checks the 403 in
  `TransactionService.update`, before routing to either writer. This is a small, intentional
  behaviour change for a `user` editing a payment-generated row on an archived account: it was a
  409 and is now a 403. Document it in the PR.
- **Pre-checks outside the locks are safe**: whether a row is a bill pair cannot change while it
  exists.
  - Pay only creates new rows.
  - #181 refuses linking and unlinking payment-generated rows.
  - Undo deletes the rows, so a request racing it ends in the 404.
  - The `bank_bill_payments` row cannot vanish under living transactions: a paid bill cannot be
    deleted (409), and an account with transactions cannot be deleted either.
- **Down migration**: it unlinks every bill pair, including pairs created by pay after the up ran.
  This is acceptable because down reverts the feature. Pay keeps working after a down because the
  code still creates new transfer rows.
