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

## Prerequisites (blocking)

This issue builds on code that does not exist yet on `main`:

- **#183**: the `transfer` response field and its batched counterpart lookup.
- **#184**: the pair-aware `PATCH` / `DELETE`:
  - mirrored amount;
  - `TRANSFER_COUNTERPART_CLEARED`;
  - transfer-row `FOR UPDATE`.
- **#186**: the frontend ⇄ marker and the "also updates `<counterpart>`" hint.

Only #182 (the `bank_transfers` table and `bank_transactions.transfer_id`) is merged.

- The backend work must start after #183 and #184 are merged.
- The frontend work must start after #186 is merged.

If this plan is picked up earlier, stop and report rather than re-implementing those issues
here.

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
  invalidation already covers both ledgers.
- **`architect`** updates the docs in the same PR, unless #187 already covers them:
  - `docs/agents/modules/bank/bills.md` (*Paying, skipping and undoing*): the pair is linked, undo
    removes the transfer row, and the lock order.
  - `docs/agents/modules/bank/transactions.md` (*Roles* and the linked-transfers section): the
    bill-pair rules, `BILL_PAYMENT_TRANSACTION`, the `bank_bill_payments.amount` sync, and the
    charge outside the group.
  - Record in #181 that bill-payment pairs must not be unlinkable.
