# Plan: Linked transfers: bill payments as linked operations

Issue: [180-linked-transfers-bill-payments-as-linked-operations.md](../../issues/180-linked-transfers-bill-payments-as-linked-operations.md)

## Overview

Make a `paid` bill payment one linked pair. The payment (+) on the debt or provider account and
the withdrawal (−) on the paying account share a `bank_transfers` group. The charge row stays
outside the group.

- **Backend**:
  - Pay writes the `bank_transfers` row and links the pair.
  - Undo removes the transfer row.
  - The transaction routes refuse `DELETE` on a linked bill-payment row with 409
    `BILL_PAYMENT_TRANSACTION`.
  - A mirrored amount edit also updates `bank_bill_payments.amount`.
  - A data migration backfills existing paid payments.
- **Frontend**:
  - Hides Delete on linked bill-payment rows and shows the hint "Undo the payment from the
    bill" instead.
  - Maps the new 409 to that message.
- No new routes and no new response fields.

## Agents involved

- [backend](backend.md)
- [frontend](frontend.md)

## Prerequisites (merged)

This issue builds on the linked-transfer work, all merged on `main`:

- **#182**: the `bank_transfers` table and `bank_transactions.transfer_id`.
- **#183**: the `transfer` response field and its batched counterpart lookup
  (`TransferCounterpartQuery`).
- **#184**: the pair-aware `PATCH` / `DELETE` in `TransferPairWriter` (mirrored amount,
  `TRANSFER_COUNTERPART_CLEARED`, transfer-row `FOR UPDATE` via `lockTransfer`).
- **#186**: the frontend ⇄ marker (`TransferMarker`) and the "also updates `<counterpart>`" hint.
- **#181**: link / unlink. It already refuses linking and unlinking payment-generated rows
  (409 `TRANSACTION_NOT_LINKABLE`, reason `payment_generated`), and the frontend hides Unlink on
  them. The "bill pairs are not unlinkable" constraint needs no work here.

## Shared contracts

- **Detecting a linked bill-payment row**: `payment_generated === true && transfer !== null`.
  - `payment_generated` is the existing per-row field.
  - `transfer` is #183's field:
    `transfer: null | { id, counterpart: { transaction_id, account_id, account_name, account_archived, cleared } }`.
  - On a bill pair, the payment row's counterpart is the paying account and vice versa.
  - The charge row always has `transfer: null`.
- **New error**: HTTP 409 on `DELETE <base>/accounts/:accountId/transactions/:transactionId.json`
  when the row is a linked bill-payment row.

  ```json
  { "statusCode": 409, "code": "BILL_PAYMENT_TRANSACTION",
    "message": "Undo the payment from the bill instead" }
  ```

  The envelope matches the existing 409s (e.g. `TRANSACTION_CLEARED`).
- **Roles are unchanged**:
  - Bill-pair rows are payment-generated, so a `PATCH` needs `admin` (a `user` gets 403).
  - `DELETE` already needs `admin` (guard).
- **Check order on the transaction routes**: 404 → 400 → 403 → 409 for plain and linked rows.
  The payment-generated 403 and the `BILL_PAYMENT_TRANSACTION` 409 are pre-checked in
  `TransactionService`, before either writer runs (see backend.md).
- **Lock order** (shared by undo, #184's pair edit and pair delete; see backend.md):
  1. accounts `FOR UPDATE`, ascending id;
  2. open statements;
  3. the `bank_transfers` row `FOR UPDATE`;
  4. transaction rows, ascending id;
  5. the `bank_bill_payments` row last.

## Review and documentation (outside the agent plans)

- **`security` and `data-access`**: review the changed authorization paths:
  - the `DELETE` refusal;
  - the 403-before-409 order on `PATCH`;
  - counterpart exposure on bill pairs, which are same-owner by the paying-account resolver.

  No new routes or fields.
- **`cache`**: confirm nothing changes for Navi. There are no new routes, and owner-prefix
  invalidation already covers both ledgers. Also confirm that the bill-history routes sit under
  the same owner prefix: a mirrored amount edit on a bill pair now changes bill history too.
- **`architect`** updates the docs in the same PR (#187, which folds the linked-transfer specs
  into the permanent docs, is still open):
  - `docs/agents/modules/bank/bills.md` (*Paying, skipping and undoing*): the pair is linked, undo
    removes the transfer row, and the lock order.
  - `docs/agents/modules/bank/bills.md` (*Edge cases*, item 3 "Linked transaction edited or
    deleted by hand"): rewrite it for linked pairs. Deleting a pair row is refused, and an amount
    edit mirrors and updates the payment amount. Only unlinked legacy pairs and the charge keep
    the old behaviour.
  - `docs/agents/modules/bank/transactions.md` (*Roles* and the linked-transfers section): the
    bill-pair rules, `BILL_PAYMENT_TRANSACTION`, the `bank_bill_payments.amount` sync, and the
    charge outside the group.
