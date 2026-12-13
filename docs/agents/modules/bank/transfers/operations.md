# Bank — Transfers → Operations

Part of [Bank — Transfers](../transfers.md). Creating, editing, deleting, linking and unlinking a transfer.

## Creating a transfer

`POST <base>/accounts/:accountId/transfers.json` — the path account is the **source**, the body
names the destination (`destination_account_id`) and a **positive** `amount`; the service writes
`-X` / `+X`. One DB transaction writes the transfer row, the source row and the destination row,
both rows with the same `date` and `notes`.

- **Description** — optional. A given description is used on **both** sides; absent, the labels
  are `Transfer to <destination name>` on the source and `Transfer from <source name>` on the
  destination.
- **Check order** is the bank convention **404 → 400 → 422 → 409**:

| # | Case | Response |
|---|---|---|
| 1 | Source missing, of another owner, or of type `provider_expense` | Uniform `404` |
| 2 | Body invalid: unknown keys, bad ids / date, amount zero, negative or with too many decimals, over-long description / notes | `400` (`VALIDATION_FAILED`, or `BAD_REQUEST` for a malformed amount) |
| 3 | Destination is the **same account** | `422 TRANSFER_SAME_ACCOUNT` |
| 4 | Destination missing, of another owner or context, `provider_expense`, or **archived** | One uniform `422 ACCOUNT_NOT_FOUND` (the body-reference code bills use): it never reveals whether another owner's account exists, and an archived destination simply can't be chosen |
| 5 | Currency mismatch | `422 CURRENCY_MISMATCH` |
| 6 | **Archived source** | `409 ACCOUNT_ARCHIVED` — checked after the destination, so an archived destination is a `422` |
| 7 | Deadlock / lock timeout | `409 CONCURRENT_UPDATE` |

The writer re-checks the destination, the currency and the source's archived state under the
account locks (both accounts share-locked in ascending id order), so a change between the pre-read
and the write is caught. The date may not be after UTC today + 1 day, as everywhere in bank.

## Edit and delete

There are **no transfer `PATCH` / `DELETE` routes**: a linked row is edited and deleted through
the existing transaction routes, on either side, so there is never a second way to do the same
thing. Rows **without** a `transfer_id` behave exactly as before.

| Field | Behaviour | Why |
|---|---|---|
| `amount` | **Mirrored** — editing either side to X sets the other to `-X`. A sign flip answers `400 TRANSFER_DIRECTION_FIXED`; a zero amount `400 VALIDATION_FAILED`. An unchanged amount is not a pair edit | Money out must equal money in |
| `date` | **Independent per side**; both default to the same date at creation | Real transfers land a day apart (TED / DOC, weekends), and reconciliation matches each side against its own statement |
| `description` / `notes` | **Independent** per side | Each ledger wants its own label |
| `accountId` | Not editable (as today) | Changing either account means deleting the transfer and creating a new one |

- **Delete** — deleting **either** side deletes **both** transactions and the `bank_transfers`
  row in one DB transaction (a tick on an open statement goes with its row). Deleting still needs
  `admin`.
- **Concurrency** — an edit that touches both sides takes the locks in a fixed order: both
  account rows `FOR UPDATE` in ascending account id, the open statement (date edits only), the
  `bank_transfers` row `FOR UPDATE`, then both transaction rows in ascending id. A deadlock or
  lock timeout, or a pair that changed under the locks, answers `409 CONCURRENT_UPDATE`. The
  counterpart lookup is an unlocked pre-read, outside the DB transaction. A `PATCH` without
  `amount` locks and checks only the addressed side.
- A **bill-payment pair** keeps `bank_bill_payments.amount` in sync on a mirrored edit, and
  refuses delete (`409 BILL_PAYMENT_TRANSACTION`) — see [Bill payments](#bill-payments).

## Bill payments

A bill payment writes its payment (`+`) and withdrawal (`-`) as one linked pair on this model;
the **charge** stays outside the group, and the rows are `payment_generated`. A provider or debt
source is allowed there even though manual transfers exclude it. The pair is mirrored on edit,
refuses delete (`409 BILL_PAYMENT_TRANSACTION`, undo the payment from the bill) and cannot be
linked or unlinked by hand. See [Bills → Payments](../bills/payments.md#paying-skipping-and-undoing)
([#180](https://github.com/darthjee/ward/issues/180)).

## Link and unlink

- **Link** — from a transaction on one account (the **path** row), the user names a counterpart
  transaction on another account of the same owner. Both become one linked transfer with the
  semantics above (mirrored amount, delete-both, [pair rule](model.md#pair-rule)). Linking is always an explicit user action: no heuristic,
  automatic or bulk linking
  (false positives would mirror edits and delete both rows).
- **Unlink** — from either side of a manual transfer. Sets `transfer_id = NULL` on both rows and
  deletes the `bank_transfers` row, in one DB transaction (no orphan transfer rows). Both rows stay
  as ordinary, independent transactions.
- **Nothing else changes** — amounts, dates, descriptions, notes and reconciliation ticks are
  untouched in both directions. Dates may differ (real transfers land days apart) and descriptions
  may disagree; there is no automatic "Transfer to …" relabelling and no amount fix-up.
- **Direction** comes from the signs; the body carries no direction.
- **Link → unlink → link again** is allowed; each link creates a new `bank_transfers` row.
- **Bill payments** are linked by the payment writer, not by these routes: a payment-generated
  row can be neither linked nor unlinked here (taking a bill pair apart is the Undo flow), see
  [Bill payments](#bill-payments).

## Validation when linking

Check order follows the bank convention **404 → 400 → 422 → 409**.

| # | Case | Response |
|---|---|---|
| 1 | Path account / transaction missing, of another owner, or path account is `provider_expense` | Uniform `404` |
| 2 | Body missing / malformed `counterpart_transaction_id`, unknown keys | `400 VALIDATION_FAILED` |
| 3 | Counterpart missing, of another owner, on a `provider_expense` account, or on an archived account | One uniform `422 TRANSACTION_NOT_FOUND` — never reveals whether another owner's transaction exists |
| 4 | Counterpart on the same account (including the path row itself) | `422 TRANSFER_SAME_ACCOUNT` |
| 5 | Account currencies differ | `422 CURRENCY_MISMATCH` |
| 6 | Amounts not opposite and equal (`a.amount ≠ −b.amount`, also covers same sign) | `422 TRANSFER_AMOUNT_MISMATCH` |
| 7 | Path account archived | `409 ACCOUNT_ARCHIVED` |
| 8 | Either row payment-generated, or already linked | `409 TRANSACTION_NOT_LINKABLE` with `reason: "payment_generated" \| "already_linked"` and `side: "self" \| "counterpart"` (payment-generated is checked before already-linked, self before counterpart) |

The body is validated by the global validation pipe before the handler runs, so a malformed body
on a path the caller doesn't own answers `400` rather than `404` — the existing behaviour of every
bank write. The pipe runs before any owner lookup, so the `400` discloses nothing.

## Unlinking

| Case | Response |
|---|---|
| Path account / transaction missing or of another owner | Uniform `404` |
| Path row is payment-generated (bill-payment group) | `409 TRANSACTION_NOT_LINKABLE`, `reason: "payment_generated"`, `side: "self"` |
| Path row not linked (`transfer_id IS NULL`) | `409 TRANSACTION_NOT_LINKED` |
| Pair changed under the locks (transfer row gone, counterpart moved) | `409 CONCURRENT_UPDATE` |
| Archived account on either side | **Allowed** — unlink changes no ledger value; blocking it would leave the user stuck |

The result is the same whichever side is called.

## Reconciliation

Linking and unlinking change no amount, date or tick, so both are allowed whatever the
reconciliation state of either side (uncleared, open-ticked, cleared):

- linking two cleared rows is safe — amount and delete were already locked per row;
- linking a cleared row to an uncleared one adds the protection: the [pair rule](model.md#pair-rule) then blocks
  mirrored amount edits and delete-both from the uncleared side (`409
  TRANSFER_COUNTERPART_CLEARED`);
- unlinking a cleared pair drops only the pair rule; each row keeps its own per-row lock;
- open ticks are kept on both sides.
