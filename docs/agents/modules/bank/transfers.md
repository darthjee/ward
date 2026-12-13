# Bank — Transfers

A transfer is two transactions, on two accounts of the **same owner**, linked through one
`bank_transfers` row (`transfer_id` on both rows). The negative row is the **source**, the
positive one the **destination**. Linked rows move together: a mirrored amount, delete-both and a
pair lock over [reconciliation](reconciliation/lifecycle-and-locks.md#lock-matrix). It was delivered by the *Linked
transfers* epic ([#86](https://github.com/darthjee/ward/issues/86)); bill payments are written on
the same link model ([#180](https://github.com/darthjee/ward/issues/180)), and existing
transactions can be linked or unlinked after the fact
([#181](https://github.com/darthjee/ward/issues/181)).

Per-endpoint reference: [Routes — Bank → Transfers](../../backend/routes/bank/transfers.md).
Screens: [UI — Linked transfers](ui/linked-transfers.md#linked-transfers-create-and-linked-rows).

## Scope

- **Same owner only** — both accounts must have the exact same owner: Personal to Personal, or
  organization A to organization A. Personal to organization, and organization to organization,
  stay two independent manual transactions.
- **Account types** — `regular`, `debt` and `investment` may be either side; **`provider_expense`
  is never allowed** on a manual transfer (create or link): provider money flows through bill
  payments, and an ad-hoc transfer into a provider would bypass the bill / charge / accountant
  hand-off logic. Bill payments are the one exception, written by the payment writer (see
  [Bill payments](#bill-payments)). Examples: regular to regular, regular to investment, regular
  to debt (an extra payment towards a debt), investment to investment.
- **Sign convention** — always `-X` on the source and `+X` on the destination, as a bill payment
  writes a withdrawal (`-`) on the paying account and a payment (`+`) on the debt / provider.
  The direction comes from the sign, not from the schema.
- **One currency** — both accounts share a currency; a mismatch is rejected
  (`CURRENCY_MISMATCH`). There is no conversion (see [Deferred](#deferred)).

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

## Pair rule

The per-row [lock matrix](reconciliation/lifecycle-and-locks.md#lock-matrix) still applies to each side; linking only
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

## Bill payments

A bill payment writes its payment (`+`) and withdrawal (`-`) as one linked pair on this model;
the **charge** stays outside the group, and the rows are `payment_generated`. A provider or debt
source is allowed there even though manual transfers exclude it. The pair is mirrored on edit,
refuses delete (`409 BILL_PAYMENT_TRANSACTION`, undo the payment from the bill) and cannot be
linked or unlinked by hand. See [Bills → Payments](bills/payments.md#paying-skipping-and-undoing)
([#180](https://github.com/darthjee/ward/issues/180)).

## Link and unlink

- **Link** — from a transaction on one account (the **path** row), the user names a counterpart
  transaction on another account of the same owner. Both become one linked transfer with the
  semantics above (mirrored amount, delete-both, pair rule). Linking is always an explicit user action: no heuristic, automatic or bulk linking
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
- linking a cleared row to an uncleared one adds the protection: the [pair rule](#pair-rule) then blocks
  mirrored amount edits and delete-both from the uncleared side (`409
  TRANSFER_COUNTERPART_CLEARED`);
- unlinking a cleared pair drops only the pair rule; each row keeps its own per-row lock;
- open ticks are kept on both sides.

## Concurrency and locks

All in one DB transaction (`TransferLinkWriter`), wrapped in `mapDeadlock` (lock timeout /
deadlock → `409 CONCURRENT_UPDATE`), following the lock order of [Edit and delete](#edit-and-delete):

- **Link** — reads the path account, path row and counterpart without locks (so `404` precedes
  `422`); the counterpart pre-read is already owner-scoped, so another owner's row answers the
  uniform `422` before the write transaction opens and no foreign account row is ever locked
  (no timing or lock-wait oracle). It then locks both accounts in ascending id order (path account `FOR UPDATE`, counterpart
  account share-locked `pessimistic_read`, as `paying-account.resolver.ts` does, so it can't be
  archived under the link), runs the `422` checks, locks both transaction rows `FOR UPDATE` in
  ascending id order and re-checks everything — including `transfer_id IS NULL` — under the
  locks. Of two concurrent links claiming the same row (A↔B and A↔C) exactly one wins; the loser
  gets `409 TRANSACTION_NOT_LINKABLE` / `already_linked`.
- **Unlink** — locks both accounts, then the `bank_transfers` row `FOR UPDATE` (the same lock
  the mirrored PATCH / delete-both writer takes), then both rows, and re-checks
  payment-generated and the link state under the locks. Whichever of unlink and a
  mirrored PATCH / delete-both runs second sees the new state: unlinked → ordinary PATCH; deleted
  → `404`.

## Roles and data sensitivity

| Operation | Role (in an organization) | Why |
|---|---|---|
| Create a transfer | `user` | It creates two transactions, each needing `user`; both accounts are in the same organization, so the role check is the same on both sides |
| Link / unlink | `user` | Like editing a transaction, they change no ledger value and both rows belong to the same owner |
| Edit a linked row (mirrored `amount`; one side's `date` / `description` / `notes`) | `user` | As an ordinary transaction |
| Delete a linked row (deletes both) | `admin` | As an ordinary delete, so linking grants no delete power |

- Personal records: owner only. Too-low role: uniform `403`; miss: uniform `404`; Ward's global
  `is_admin` sees nothing.
- Manual transfer rows are **not** payment-generated (`payment_generated` stays `false`), so a
  `user` may edit them. Bill-payment pairs are payment-generated: editing needs `admin`.

### The `transfer` field

Ledger rows and every transaction response (create, update, both sides of a transfer / link
response) carry a minimal `transfer` field:

```json
"transfer": null
"transfer": { "id": 9, "counterpart": { "transaction_id": 42, "account_id": 12,
              "account_name": "Savings", "account_type": "investment",
              "account_archived": false, "cleared": false } }
```

- `null` for an unlinked row (the key is always present). `cleared` is true when the counterpart
  is in a **finished** reconciliation, so the UI can lock the pair before hitting the `409`.
- Safe because both sides share one owner: whoever reads this ledger can already read the
  counterpart's.
- **Deliberately omitted**: account number (not even masked), balance and currency (the currency
  is the same), owner fields.
- Unchanged: bodies never logged, descriptions rendered escaped, no authorship column
  ([#95](https://github.com/darthjee/ward/issues/95)), no credentials stored.

## Caching

- Every transfer route is `@CachePolicy(CacheClass.Never)` (`X-Skip-Cache`), like every bank
  write; `TransfersController` and `TransferLinksController` are `@OwnerScopedController('bank')`,
  so they get the class-level `InvalidatesOwner()`. No new `GET` route: nothing to cache, nothing
  for Navi to warm.
- **Counterpart staleness** — owner writes invalidate the **whole owner prefix** (`/bank` or
  `/orgs/<id>/bank`) and both sides share one owner, so a `2xx` create, mirrored `PATCH`,
  delete-both, link or unlink clears both ledgers, both account details (balances) and the
  account lists at once. No per-account `InvalidatesPaths` is needed.
- **Constraint** — if bank ever moves to per-account invalidation, **every transfer write must
  list both accounts' paths**. See [Caching → Invalidation](../../architecture/caching.md).
- `400` / `409` / `422` emit no invalidation and are never cached.

## Performance

- **Ledger read** — each page (at most 50 rows) needs the counterpart's account name, type,
  archived flag and cleared state for its linked rows. `TransferCounterpartQuery` runs **one
  batched query per page** (none when no row is linked): `bank_transactions` by `transfer_id`
  joined to `bank_accounts` and `bank_reconciliations`, served by the `transfer_id` index, paired
  in memory. It is **not** a join inside the ledger query: the running-balance window function
  runs over the whole ledger before the `LIMIT`, and joining there would widen every row of that
  scan. The running balance, balance sums and account-list balances never read `transfer_id`.
- **Writes** — create is one DB transaction (one transfer row, two inserts, validation reads on
  the two accounts); a mirrored edit or delete-both is the lock sequence above plus two row
  writes. The lock is per transfer, so there is no contention beyond the pair.
- **Memory** — no idle cost (all logic is in the lazy `BankModule`; the resident additions are
  one entity and two thin controllers), no new dependency, no large in-memory work.

## Edge cases

- **Transfer into a debt** with scheduled bills is a plain transfer: it does **not** pay or close
  any occurrence — that stays the Pay flow. The UI shows a hint.
- **Archived account on either side** — a mirrored `amount` edit and a delete are refused
  (`409 ACCOUNT_ARCHIVED`); `date` / `description` / `notes` edits check only the edited side;
  unlink is allowed.
- **Moving an account between owners** ([#93](https://github.com/darthjee/ward/issues/93)) would
  break "same owner" for existing transfers: it must block the move while the account has linked
  rows, or unlink them first (unlink exists, so #93 can offer it).
- **Existing manual pairs** (recorded before linked transfers) stay unlinked until the user links
  them; there is no backfill and no heuristic auto-linking (false positives would mirror edits and
  delete both rows of an unrelated pair).
- **Frontend and cached responses** — the frontend treats a missing `transfer` as `null`, in case
  a cached pre-deploy response is served.

## Alternatives considered

| Alternative | Verdict |
|---|---|
| **Status quo + UI helper** — one form creates both transactions, unlinked | Rejected: fixes only typing; edits and deletes still drift apart, which is the actual problem |
| **One row with two accounts** (`from_account_id`, `to_account_id`) | Rejected: breaks "a transaction belongs to one account", the per-account ledger index, the running-balance window function and per-account reconciliation (each side clears against a different statement) |
| **Full double-entry accounting** (journal entries + postings) | Rejected: rewrites the whole bank ledger model for one feature |
| **"In transit" clearing account** — source, transit, destination | Rejected: a fake account per owner, double the rows, and the legs still need linking |
| **Two ordinary rows sharing a `transfer_id` group** | **Chosen**: each account keeps normal ledger rows, so running balance, pagination, reconciliation and the lock matrix work unchanged; the link adds pair consistency on top |
| **Self-referencing `linked_transaction_id`** | Rejected: circular FK (insert both, then update both), consistency purely in the service, limited to pairs (no fit for bill payments) |
| **`bank_transfers (source_transaction_id, destination_transaction_id)`** | Rejected: explicit direction and DB-enforced uniqueness, but every ledger row needs a two-way join to know it is linked, and it is still fixed to two slots |
| **Transfer `PATCH` / `DELETE` routes** | Rejected: a second way to do what the transaction routes already do |

## Deferred

- Recurring / scheduled transfers: [#228](https://github.com/darthjee/ward/issues/228)
- Currency conversion (transfers between currencies): [#88](https://github.com/darthjee/ward/issues/88)
- Moving an account between owners: [#93](https://github.com/darthjee/ward/issues/93)
- Cross-account reconciliation: each side reconciles against its own statement; the counterpart
  only shows as a marker.

## Links

- Linked transfers epic: [#86](https://github.com/darthjee/ward/issues/86)
- Link / unlink: [#181](https://github.com/darthjee/ward/issues/181)
- Bill payments on the link model: [#180](https://github.com/darthjee/ward/issues/180)
- Recurring / scheduled transfers: [#228](https://github.com/darthjee/ward/issues/228)
