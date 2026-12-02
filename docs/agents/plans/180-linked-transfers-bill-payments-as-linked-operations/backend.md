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

**Relied on (must already be merged)**:

- #183: the `transfer` field and its batched counterpart query.
- #184:
  - mirrored amount;
  - sign-flip 400;
  - `TRANSFER_COUNTERPART_CLEARED`;
  - pair delete;
  - transfer-row `FOR UPDATE`.

**Lock order**, fixed here for undo, pair edit and pair delete:

1. accounts `FOR UPDATE`, ascending id (`lockPaymentAccounts` / `lockAccount`);
2. open statements;
3. the `bank_transfers` row `FOR UPDATE`;
4. transaction rows, ascending id;
5. `bank_bill_payments` (update or delete).

If #184 merged with a different order, align #184's code to this one in this PR. Do not keep two
orders. A deadlock still maps to 409 `CONCURRENT_UPDATE` through `mapDeadlock`.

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
  - `bank/transaction.writer.ts` `update()` checks in this order:
    1. account lock and archived;
    2. row lock;
    3. `isPaymentGenerated` and `assertMayEdit` (403);
    4. `assertEditAllowed`.
  - `delete()` has no payment-generated check.
  - Payment-generated detection is `bank/payment-generated.query.ts`.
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

- **Blocking dependencies**: #183 and #184 must be merged first. Their code is not on `main` at
  planning time.
- **Provider source**: manual transfers (#183) exclude `provider_expense` accounts. The bill
  writer bypasses that resolver entirely and creates the `Transfer` itself, so no exception flag is
  needed in #183's code. Do not route bill payments through the transfer-create writer.
- **`bank_bill_payments.amount` sign**: the stored amount is the positive magnitude. On a mirrored
  edit, store `abs(newAmount)`. The sign-flip 400 from #184 already guarantees the direction.
- **Check order on `PATCH`**: today `ACCOUNT_ARCHIVED` fires before the payment-generated 403. The
  issue requires 404 → 400 → 403 → 409. Step 04 moves `assertMayEdit` ahead of the archived check.
  This is a small, intentional behaviour change for a `user` editing a payment-generated row on an
  archived account: it was a 409 and is now a 403. Document it in the PR.
- **Down migration**: it unlinks every bill pair, including pairs created by pay after the up ran.
  This is acceptable because down reverts the feature. Pay keeps working after a down because the
  code still creates new transfer rows.
