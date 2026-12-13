# Bank — Transfers → Model

Part of [Bank — Transfers](../transfers.md). The link model and the pair rule over the lock matrix.

## Link model

A **group id** shared by the linked transactions:

- **`bank_transfers (id, created_at, updated_at)`** — no owner columns: it inherits its owner from
  its transactions (the pattern of `bank_bill_payments`); the service guarantees both sides share
  one owner.
- **`bank_transactions.transfer_id`** — nullable, indexed (`idx_bank_transactions_transfer_id`),
  FK `fk_bank_transactions_transfer_id` → `bank_transfers(id)` **`ON DELETE RESTRICT`**. `NULL` is
  an ordinary, unlinked transaction. The counterpart of a row is `WHERE transfer_id = ? AND id <> ?`.
- **Why `RESTRICT`, not `CASCADE`** — the service deletes the two transactions first and the
  transfer row last; the FK only guards against a transfer row vanishing while transactions still
  reference it. `CASCADE` would let a raw delete of the transfer remove ledger rows without the
  reconciliation checks.
- **Pair integrity** is enforced by the service, not the database: the `bank_transfers` row and
  both transactions are written in **one DB transaction**.
- **No backfill** — migration `bank-create-transfers` is additive; every existing transaction
  stays `transfer_id = NULL`. The FK is raw SQL (the `typeorm_metadata` pitfall noted in the
  reconciliation migration). Rolling back drops the column and the table: links are lost, every
  transaction survives. A later data migration (`bank-link-bill-payment-transfers`, #180) links
  the already-paid bill payments; nothing else is auto-linked.
- **`transfer_id` is never accepted in a body** (like `reconciliationId`): it is set only by the
  transfer, link and bill-payment writers; sending it is the existing `400` for unknown fields.
- Account deletion is already blocked (`409`) while the account has transactions, so it can never
  orphan one side.

## Pair rule

The per-row [lock matrix](../reconciliation/lifecycle-and-locks.md#lock-matrix) still applies to each side; linking only
adds the **pair rule**: an operation that touches both sides checks both.

| Operation | Checks | Result |
|---|---|---|
| Tick / untick / finish / undo a statement | Each side alone, against **its own account's** statement | Unchanged by linking; the two sides reconcile independently and may be cleared at different times |
| `PATCH` `amount` (mirrored) | **Both** sides, and both accounts' archived state | `409` if **either** side is cleared and the value changes, or either account is archived; open-ticked sides keep their ticks |
| `PATCH` `date` | The edited side only | The existing matrix, including the untick-on-move-outside-range rule |
| `PATCH` `description` / `notes` | The edited side only | Always allowed |
| `DELETE` (deletes both) | **Both** sides, and both accounts' archived state | `409` if **either** side is cleared or either account is archived; otherwise both go, each tick with its row |

- **Error codes** — when the edited row itself is cleared: `409 TRANSACTION_CLEARED` (the addressed
  side always wins). When the block comes from the **counterpart**: `409
  TRANSFER_COUNTERPART_CLEARED`, so the UI can name the other account and send the user to its
  statement; reusing `TRANSACTION_CLEARED` would be confusing because the edited row shows no
  cleared marker. Either account archived: `409 ACCOUNT_ARCHIVED`.
- **No role bypass** — `admin` included; the way out is undoing that account's statement.
- **Reconcile mode** — ticking one side has no effect on the other account's session; the
  counterpart only shows as a marker.
