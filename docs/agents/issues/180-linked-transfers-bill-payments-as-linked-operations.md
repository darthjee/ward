# Issue: Linked transfers: bill payments as linked operations

## What it covers

Retrofit bill payments onto the linked-transfer model introduced by #86: the payment (+) on the
debt / provider and the withdrawal (−) on the paying account become one linked pair, so they move
together instead of being independent ordinary transactions.

## Decisions it must respect

- Bill payments stay keyed by the nominal due date.
- One currency per account.
- The `transfer_id` group model, the pair rule and the `transfer` response field of #86
  (#182 → #186).

## Where these decisions live

- Paying a bill: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#paying-skipping-and-undoing
- Payment-generated transactions: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#roles

## Origin

Split from #86 (Linked transfers) during its enhancement; depends on #86's link model.

## Scope

### In scope

- **Pay** — a `paid` bill payment writes a `bank_transfers` row and puts the **payment (+)** and
  the **withdrawal (−)** in that group (`transfer_id`), in the same DB transaction as today.
- **Pair-aware edit** of the two linked rows through the existing transaction routes (as #184).
- **Delete** of a linked bill-payment row is refused, pointing to Undo.
- **Undo** also removes the `bank_transfers` row.
- **Backfill** of existing paid payments into links (deterministic, see Backward compatibility).
- **UI** — the generic ⇄ marker from #186 plus the bill-payment-specific Delete lock.

### Out of scope

- **The charge row** — it stays outside the group (see The charge row).
- **Skipped payments** — no transactions, nothing to link.
- **Linking / unlinking** (#181) — constraint recorded for #181: bill-payment pairs must **not**
  be unlinkable there (Undo is the only way to take them apart).
- **Moving accounts between owners** (#93) — same constraint as manual transfers.

## The charge row

The charge (`record_charge`, a − on the **same provider** account as the payment) stays **outside
the link group**, tied to the payment only by `bank_bill_payments.charge_transaction_id`, as today.

- The link is a **two-account** relation: the `transfer.counterpart` shape of #86 is singular, and
  a third row on the provider would give the provider side two "counterparts".
- The charge has its own life cycle (accountant hand-off: sent / unsent); mirroring it would
  silently change a charge already handed to the accountant.
- The charge keeps `transfer_id = NULL`, `payment_generated = true` (admin-only edit), and Undo
  still deletes it.

## Link and back-references

- **The `bank_bill_payments` FKs stay** (`payment_transaction_id`, `withdrawal_transaction_id`,
  `charge_transaction_id`) — Undo, history and the charge depend on them.
- **No back-reference column on `bank_transfers`.** A linked row is identified as a bill-payment
  pair by `payment_generated = true` **and** `transfer != null`. `payment_generated` is already
  computed per row by the existing payment-generated query against those FKs, so no new query or
  column is needed.
- The `bank_transfers` row carries no owner (as in #86); the paying-account resolver already
  guarantees the same owner and currency.
- The writer creates the `bank_transfers` row before the two transactions and sets their
  `transfer_id`; a provider (`provider_expense`) source is allowed here even though manual
  transfers exclude it — bills are the sanctioned path into a provider.

## Edit and delete semantics

Through the existing `PATCH` / `DELETE …/transactions/:id.json` routes, on either linked row.

| Operation | Behaviour |
|---|---|
| `amount` | **Mirrored** (as #86): X on the payment sets −X on the withdrawal and vice versa; a sign flip → 400. Also updates **`bank_bill_payments.amount`** in the same DB transaction, so bill history matches the ledger. The charge **never** follows (as today): it is edited on its own, so a correction never changes what the accountant sees |
| `date` | Independent per side (as #86). `bank_bill_payments.paid_on` is **not** changed (as today when the payment row is edited) |
| `description` / `notes` | Independent per side |
| Role | Unchanged: both rows are `payment_generated`, so any edit needs **`admin`**; a `user` → uniform 403 |
| `DELETE` either linked row | **409 `BILL_PAYMENT_TRANSACTION`** — "undo the payment from the bill instead". Deleting both would leave a `paid` occurrence with no transactions; making DELETE an undo would give two ways to do the same thing |
| `DELETE` the charge | Unchanged (admin; the FK goes `NULL`) |

- Locks follow the #86 pair rule: a mirrored amount edit is blocked when either side is cleared
  (`TRANSACTION_CLEARED` for the edited row, `TRANSFER_COUNTERPART_CLEARED` for the other side) or
  either account is archived (`ACCOUNT_ARCHIVED`).
- Check order 404 → 400 → 403 → 409 as elsewhere; the `BILL_PAYMENT_TRANSACTION` 409 is checked
  before the cleared / archived 409s (it does not depend on lock state).

## Undo

- Unchanged checks: 409 `TRANSACTION_CLEARED` when **any** of the three transactions is cleared
  (undo is a bill-level operation, so the counterpart code is not used); 409 `ACCOUNT_ARCHIVED`.
- Deletes, in one DB transaction: the transactions, **then** the `bank_transfers` row (the FK is
  `ON DELETE RESTRICT`), then the `bank_bill_payments` row.
- **Locking** — undo also takes the `bank_transfers` row `FOR UPDATE`; the planning step fixes one
  lock order shared with the pair-aware edit (#184) so they cannot deadlock; a deadlock still maps
  to `CONCURRENT_UPDATE`.

## Edge cases

| # | Case | Behaviour |
|---|---|---|
| 1 | One side of an old payment was deleted (FK already `NULL`) | Not linked by the backfill; behaves as today |
| 2 | Old pair whose amounts no longer mirror (an admin edited one side) | Not linked by the backfill; behaves as today |
| 3 | Mirrored amount edit with the counterpart cleared | 409 `TRANSFER_COUNTERPART_CLEARED` |
| 4 | Mirrored amount edit with an archived source or paying account | 409 `ACCOUNT_ARCHIVED` |
| 5 | `user` edits a linked bill-payment row | 403 (payment-generated, as today) |
| 6 | Undo racing a mirrored edit | Serialized by the `FOR UPDATE` on the transfer row |
| 7 | Payment with `record_charge = false` | Only the pair exists; nothing else changes |
| 8 | Paying account deleted later (`payingAccountId` → `NULL`) | Impossible while it has transactions (account delete is 409), so the pair cannot be orphaned |

## Backward compatibility

- **Existing paid payments are backfilled into links** by a data migration. Unlike manual pairs
  (#86 rejected heuristic auto-linking), a bill payment names its pair exactly through its FKs,
  so there are no false positives.
- Linked only when **both** `payment_transaction_id` and `withdrawal_transaction_id` are set,
  both rows still exist, and `payment.amount = −withdrawal.amount`; anything else stays unlinked.
- The migration creates one `bank_transfers` row per qualifying payment and sets `transfer_id`
  on its two rows (mapping technique left to planning: a per-row loop or a temporary mapping
  column). Down: clears those `transfer_id`s and deletes those transfer rows.
- Behaviour changes for existing data: amount edits on a bill pair now mirror; DELETE of a bill
  pair row now 409s (previously an admin could delete one side). Both are intentional.
- No API shape change beyond #86's `transfer` field; the new 409 code is additive.

## UI

- Linked bill-payment rows get the ⇄ marker from #186 (counterpart account name and link) on both
  the provider / debt and the paying account ledgers.
- The amount hint "also updates `<counterpart>`" applies (admin only, since `user` cannot edit).
- **Delete is hidden** on rows with `payment_generated && transfer`, replaced by a hint "Undo
  the payment from the bill"; `BILL_PAYMENT_TRANSACTION` maps to the same message.
- No link from the row to the bill in v1 (would need a back-reference; out of scope).

## Owning module

`bank`, lazy tier. All changes are in-module: `BillPaymentWriter` (pay / undo),
`TransactionService` (pair rules, `BILL_PAYMENT_TRANSACTION`, `bank_bill_payments.amount` sync),
a migration. No new routes, no resident additions, no events, no cross-module calls.

## Data sensitivity

No new exposure: the counterpart (paying account name on the provider / debt ledger and vice
versa) is always of the same owner, which the paying-account resolver enforces. No account
numbers, as in #86.

## Performance, memory and caching

- Pay / undo add one `bank_transfers` insert / delete to an existing DB transaction.
- The ledger counterpart lookup is #183's batched query; nothing new.
- The backfill runs once and touches only paid payments (small tables).
- No new routes, so no cache classes and nothing for Navi; owner-prefix invalidation already
  covers both ledgers.

## Testing strategy

- **Unit** — writer: pay writes the transfer row and links the two rows, never the charge; undo
  deletes the transfer row after the transactions. `TransactionService`: mirrored amount on a bill
  pair also updates `bank_bill_payments.amount` and not the charge; DELETE → 409
  `BILL_PAYMENT_TRANSACTION`; `user` → 403; counterpart cleared / archived → 409s.
- **e2e** — pay → both ledgers show the ⇄ marker → mirrored edit → undo; delete refused;
  owner matrix (Personal and organization).
- **Integration (MySQL)** — backfill: qualifying payments linked; missing side and non-mirrored
  pairs left unlinked; down migration; RESTRICT honoured by undo.
- **Frontend** — Delete hidden with the Undo hint on bill pairs; error message mapping.

## Alternative solutions

| Alternative | Verdict |
|---|---|
| Charge in the group (three rows) | Rejected: breaks the singular counterpart, and mirroring would change charges already sent to the accountant |
| `bank_transfers.bill_payment_id` back-reference | Rejected for v1: `payment_generated` + `transfer` already identify the pair; revisit if the UI needs a link to the bill |
| DELETE on a linked row = Undo | Rejected: two ways to do one thing, and an unexpected side effect on the bill |
| DELETE deletes both, leaving the payment row | Rejected: a `paid` occurrence with no transactions |
| Leave existing payments unlinked | Rejected: two behaviours forever for the same kind of row, and the pairing is exact |

## Dependencies

#182 (backend migration and `Transfer` entity — merged), #183 (transfer field) and #184 (pair-aware
edit / delete), with #186 for the ledger marker.
