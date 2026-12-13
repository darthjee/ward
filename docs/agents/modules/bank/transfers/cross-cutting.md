# Bank — Transfers → Cross-cutting concerns

Part of [Bank — Transfers](../transfers.md). Concurrency, roles, caching, performance and edge cases.

## Concurrency and locks

All in one DB transaction (`TransferLinkWriter`), wrapped in `mapDeadlock` (lock timeout /
deadlock → `409 CONCURRENT_UPDATE`), following the lock order of [Edit and delete](operations.md#edit-and-delete):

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
  list both accounts' paths**. See [Caching → Invalidation](../../../architecture/caching.md).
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
  the two accounts); a mirrored edit or delete-both is the lock sequence of [Edit and delete](operations.md#edit-and-delete)
  plus two row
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
