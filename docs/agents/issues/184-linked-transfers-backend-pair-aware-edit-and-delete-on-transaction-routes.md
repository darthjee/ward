# Issue: Linked transfers: backend pair-aware edit and delete on transaction routes

## Problem

Linked transfers (epic #86) model a transfer between two accounts of the same owner as **one pair of ledger transactions that move together**. #182 delivered the schema: the `bank_transfers` table and a nullable, indexed `bank_transactions.transfer_id` with an `ON DELETE RESTRICT` FK. #183 (merged) delivered the create route (`POST .../transfers.json`), the additive `transfer` field on ledger rows and transaction responses, `TransferCounterpartQuery`, and `lockTransferAccounts`.

What remains is the behaviour of the two routes that already exist: `PATCH` and `DELETE <base>/accounts/:accountId/transactions/:transactionId.json`. Today both are strictly single-row operations. Apart from serializing the `transfer` field in their responses (#183), they know nothing about `transfer_id`, so once a pair exists the two sides drift apart:

- editing the amount on one side leaves the other side at the old value, silently breaking the mirror that makes the pair one transfer;
- editing the sign turns a transfer into two unrelated rows with inconsistent direction, and nothing rejects it;
- deleting one side removes half of a transfer and leaves the counterpart dangling in the ledger of the other account, with a `bank_transfers` row that no longer has two sides;
- reconciliation made this worse: since #85 each side is cleared against its own statement independently, and a per-row lock check cannot see that the row it protects belongs to a pair.

The three lines of defence used everywhere else in the bank module — a service check, a 409 with a stable code, and a documented lock order — do not exist for the pair yet. This issue closes that gap without adding any transfer-specific PATCH or DELETE route: the routes stay the same and become pair-aware.

Rows with `transfer_id IS NULL` must behave exactly as they do today. That is a hard constraint, not a nicety: every existing transaction in production has a NULL there.

### Contract parity with the frontend already in `main`

`main` already carries #185 (the transfer form) and #186 (linked rows in the ledger). The backend they were built against is #183 (now merged) and this issue. The contract those merged slices consume is therefore fixed and this issue must deliver it byte for byte:

- the `transfer` field on ledger rows and transaction responses, exactly `transfer: null | { id, counterpart: { transaction_id, account_id, account_name, account_type, account_archived, cleared } }`;
- `409` code `TRANSFER_COUNTERPART_CLEARED` for a blocked counterpart;
- `400` on a sign flip — the frontend (`transferErrors.js`) has no fixed code for it and matches a `400` whose code or messages contain `sign` or `direction`; `TRANSFER_DIRECTION_FIXED` matches through its code, and the message must also name the direction (see *Message text*);
- delete-either-side-deletes-both, with no new route.

Any deviation here ships a backend that the frontend in `main` cannot talk to.

### Current behaviour (reference)

| Location | Behaviour today |
|---|---|
| [Routes — Bank → Transactions](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md) | `PATCH` needs `user` (`admin` when the row is payment-generated); `DELETE` needs `admin`. Both answer `409 ACCOUNT_ARCHIVED` and `409 TRANSACTION_CLEARED`. Nothing reads `transfer_id`. |
| [backend/src/bank/transaction.service.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/transaction.service.ts) | `updateTransaction` and `deleteTransaction` act on one row. No pair awareness, no counterpart lookup. |
| [backend/src/bank/transaction.writer.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/transaction.writer.ts) | Writes one row per call inside one DB transaction. No mirrored write. |
| [backend/src/bank/transactions.controller.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/transactions.controller.ts) | Parses `:accountId` / `:transactionId` and delegates. There is no transfer-specific route. |
| [backend/src/bank/transaction-response.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/transaction-response.ts) | Explicit field map; the `transfer` key already exists (#183), and `TransactionWriter.update` already fills it through `TransferCounterpartQuery`. Not touched by this issue. |
| [backend/src/bank/transfer-locks.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/transfer-locks.ts) | `lockTransferAccounts` (#183): **share** locks (`pessimistic_read`) on both accounts, ascending account id. Fit for create, which never mutates the account row; not reused here (see *Lock order*). |
| [Reconciliation → Lock matrix](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation.md) | Per-row lock matrix: a cleared row answers `409 TRANSACTION_CLEARED` on `amount` / `date` change and on delete; `description` / `notes` stay editable; an unchanged value is accepted. Each side is checked alone. |
| [Reconciliation → Concurrency](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation.md) | Fixed lock order for every bank write: account row `FOR UPDATE`, then statement row, then transaction rows in ascending id order. There is no slot for the `bank_transfers` row. |
| [backend/src/bank/bill-payment.writer.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/bill-payment.writer.ts) | The per-record `FOR UPDATE` precedent this issue copies for the transfer row. |
| [backend/src/bank/paying-account.resolver.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/paying-account.resolver.ts) | Already resolves "another account of the same owner", scoped to the owner. Model — possibly reuse — for the counterpart account lookup. |
| [Transactions](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md) | Still records linked transfers as *deferred* (#86), stating that a transfer is two independent manual transactions *until then*. That sentence stops being true when this issue lands; #187 replaces it. |

## Expected Behavior

- `PATCH` on either side with `amount` updates both rows to mirrored values, and each side's balance reflects the change immediately.
- `PATCH` with `date`, `description` or `notes` updates only the addressed row; the counterpart keeps its own values.
- `PATCH` with a sign-flipped `amount` answers `400 TRANSFER_DIRECTION_FIXED` and writes nothing.
- `DELETE` on either side removes both transactions and the `bank_transfers` row, or removes nothing at all.
- A cleared side blocks the mirrored `amount` change and the delete of the pair, with the code that names which side blocked it.
- `description` and `notes` remain editable on a cleared row, and on a pair whose counterpart is cleared.
- Rows with `transfer_id IS NULL` behave exactly as before, with no new query in their path.
- Two concurrent mirrored edits serialize (on the ascending account locks, then the group row); neither deadlocks, neither loses a mirror.
- The response shape and error codes are exactly what the merged frontend (#185, #186) consumes.

## Solution

### Proposal

No new routes. The existing two become pair-aware, and the pair logic lives in the lazy `BankModule`.

```
// backend/src/bank/transaction.service.ts / transaction.writer.ts — unchanged public signatures, pair-aware bodies
TransactionService.update(owner: OwnerContext, accountId: number, transactionId: number, dto: UpdateTransactionDto): Promise<TransactionResponse>
TransactionService.delete(owner: OwnerContext, accountId: number, transactionId: number): Promise<void>
TransactionWriter.update(owner: OwnerContext, accountId: number, transactionId: number, edit: TransactionEdit): Promise<TransactionResponse>
TransactionWriter.delete(owner: OwnerContext, accountId: number, transactionId: number): Promise<void>

// inside TransactionWriter (or a sibling linked-pair helper), within the writer's existing DB transaction
#updatePair(manager: EntityManager, ...): Promise<Transaction>   // mirrored write
#deletePair(manager: EntityManager, ...): Promise<void>          // both rows, then the bank_transfers row

// backend/src/bank/transfer-locks.ts — new helpers next to lockTransferAccounts
lockPairAccounts(manager, owner, accountIds: [number, number]): Promise<Map<number, Account>>  // FOR UPDATE via lockAccount, ascending id
lockTransfer(manager, transferId: number): Promise<Transfer | null>                             // FOR UPDATE
```

#### Semantics

1. **Row selection.** The route resolves the row owner-scoped, exactly as today. `row.transferId IS NULL` takes the existing single-row path, byte for byte. Only a non-null `transferId` enters the pair path.
2. **Counterpart resolution.** The counterpart is `SELECT ... FROM bank_transactions WHERE transfer_id = :transferId AND id <> :transactionId`. Both sides share one owner by construction (#183), so no cross-owner case can reach this query.
3. **Mirroring.** `PATCH` with `amount` present sets the edited side to the submitted value and the counterpart to its negation. The submitted amount keeps its sign convention: the source side is negative, the destination side positive. A body whose amount has the opposite sign of the stored value on the edited side is rejected with `400 TRANSFER_DIRECTION_FIXED`; direction is a property of the pair, not an editable field.
4. **Independent fields.** `date`, `description` and `notes` change only the edited side. Transfers routinely land a day apart and each side reconciles against its own statement, so mirroring the date would corrupt reconciliation on both accounts at once.
5. **Delete.** `DELETE` on either side deletes both transactions and then the `bank_transfers` row, in one DB transaction, transactions first — the FK is `ON DELETE RESTRICT` precisely so a raw transfer delete can never remove ledger rows past the reconciliation checks. Each tick goes with its row.
6. **Locks are pair-wide only where the operation is.** An operation touching both sides (mirrored `amount`, `DELETE`) checks both sides. An operation touching one side (`date`, `description`, `notes`) checks only the edited side. Per side, the existing lock matrix still applies unchanged.
7. **No role bypass.** `admin` gets no relief from any of these 409s, same as today. Roles themselves are unchanged: `user` edits, `admin` deletes.
8. **Order of checks.** The existing documented transaction PATCH order, extended in place: `404` (uniform, path ids) → `400` (DTO shape, then the zero-amount rule, then the sign rule) → `409 ACCOUNT_ARCHIVED` → `403` (payment-generated row, as today) → `409 TRANSACTION_CLEARED` → `409 TRANSFER_COUNTERPART_CLEARED`. `ACCOUNT_ARCHIVED` keeps its current place before the `403`, so the unlinked path is unchanged. A `409` never masks a `400`. The sign rule needs only the stored sign, which a pair can never change, so it is answered from the pre-read row before any lock-dependent check.

#### Conflicts raised by the pair rule

| Situation | Response |
|---|---|
| The edited / deleted row itself is cleared, and `amount` changes or the row is deleted | `409 TRANSACTION_CLEARED` (existing code, existing meaning) |
| The counterpart is cleared, on a mirrored `amount` change or on `DELETE` | `409 TRANSFER_COUNTERPART_CLEARED` (new) |
| Both sides cleared | `409 TRANSACTION_CLEARED` — the edited side always wins; see Edge cases |
| Either side's account archived, on a mirrored `amount` change or on `DELETE` | `409 ACCOUNT_ARCHIVED` |
| Unchanged `amount` sent on a cleared pair | Accepted — forms send every field |
| Sign flip on either side | `400 TRANSFER_DIRECTION_FIXED` (new) |

#### Lock order

The documented order for bank writes is account row → statement row → transaction rows in ascending id order. The pair path extends it without reordering anything:

0. **Unlocked pre-read** (pair-wide operations only): read the addressed row's `transfer_id` and the counterpart's `account_id` (one indexed lookup on `transfer_id`), so both account ids are known before the first lock. The two sides of a transfer are always on different accounts (#183 rejects `TRANSFER_SAME_ACCOUNT`, and `account_id` is not editable), so there are always exactly two account rows.
1. **Account rows**, `FOR UPDATE` through the existing `lockAccount` (exclusive, `pessimistic_write`, as every transaction PATCH/DELETE takes today — **not** #183's share-locking `lockTransferAccounts`), in **ascending account id**, never edited-first. A single-side operation locks only the edited account, exactly as today. Re-read inside the transaction, `archivedAt` rechecked there; the addressed account missing → uniform `404`.
2. **Statement rows**, `FOR UPDATE`, when needed — after all account rows, in ascending account id. Today only one is ever needed: the edited side's open statement on a `date` change (the untick check). A mirrored `amount` change and a delete take no statement lock, as the single-row path does not.
3. **The `bank_transfers` row**, `FOR UPDATE`.
4. **The transaction rows**, `FOR UPDATE` in ascending id order (one row on a single-side operation, both on a pair-wide one).

Under the locks the addressed row is re-read: gone → uniform `404`; `transfer_id` no longer the pre-read value (only possible once #181 lands) → `409 CONCURRENT_UPDATE`, same as a deadlock, never a write on stale assumptions. Whether a `PATCH` is pair-wide is decided from the body (`amount` present), so the locks are taken before the "unchanged amount" check, which runs on state re-read under them.

Why this order: locking both accounts in ascending id already serializes every pair-wide operation on the same transfer, and it is the same rule #183's create uses, so no create / edit / delete combination can take two accounts in opposite orders. Every other bank write takes one account and then its own statement, so taking all accounts before any statement cannot form a cycle with them. The group row lock is kept for the row the delete removes (the bill-payment precedent) and for single-side operations that race a delete.

### Design decisions

| Decision | Choice | Rationale |
|---|---|---|
| Where the logic lives | In `TransactionService` / `TransactionWriter` of the lazy `BankModule`, behind the existing routes | The routes are already the public surface; a parallel transfer PATCH/DELETE would duplicate the reconciliation lock checks |
| Route shape | No new route | The frontend in `main` already edits and deletes through the transaction routes |
| `amount` | Mirrored | That mirror is what makes two rows one transfer |
| `date` | Independent per side | Transfers land a day apart; each side reconciles against its own statement |
| `description` / `notes` | Independent per side | Each ledger wants its own label ("Transfer to Savings" / "Transfer from Checking") |
| Sign flip | `400 TRANSFER_DIRECTION_FIXED` | Direction is the pair's invariant; the code is consumed by the merged frontend and must be stable and distinguishable from generic validation |
| `accountId` | Not editable, as today | Moving a side is delete + create a new transfer |
| Delete | Deletes both sides and the group row | A one-sided delete leaves an orphan the ledger cannot explain |
| Counterpart-cleared block | New `409 TRANSFER_COUNTERPART_CLEARED` | The edited row shows no cleared marker, so reusing `TRANSACTION_CLEARED` would be a lie the UI cannot explain |
| Both sides cleared | `TRANSACTION_CLEARED` wins | Deterministic, and it names the side the caller can act on without leaving the page |
| Concurrency | `FOR UPDATE` on the `bank_transfers` row before mirroring or deleting | Copies the per-record pattern of the bill-payment writer; serializes two mirrored edits on one group |
| Lock order slot | Both accounts (`FOR UPDATE`, ascending id) → statement(s) → group row → transaction rows | Matches #183's ascending-account rule and the documented account → statement → rows order; an unlocked pre-read supplies the counterpart account id |
| Account lock mode | Exclusive (`lockAccount`), not #183's share lock | Transaction PATCH/DELETE already take the account `FOR UPDATE`; a share lock would let two mirrored edits interleave until upgrade and deadlock |
| Zero amount | `400 VALIDATION_FAILED` "amount of a transfer must not be zero" | A pair is created with a non-zero amount (#183 requires `> 0`); zero has no direction and would make the pair indistinguishable from a no-op |
| Counterpart resolver | Model on `PayingAccountResolver`, possibly sharing it | It already resolves "another account of the same owner" |
| Cross-module | Nothing new — still only `auth` through `OwnerContextGuard`; no events | Consistent with bill payments, which are an in-module call in one DB transaction |
| Cache | Unchanged | These writes already invalidate the whole owner prefix, which covers both accounts |

#### Edge cases (pinned)

- **Both sides cleared.** The edited side wins: `409 TRANSACTION_CLEARED`. `TRANSFER_COUNTERPART_CLEARED` is answered only when the edited row is not itself cleared. One code, one next action, no ambiguity about which statement to undo first.
- **Unchanged `amount` on a cleared pair.** Accepted, no write to the counterpart. Re-sending the value already stored on the edited side is an idempotent success — never `409`, never a second mirror write. Forms and retries depend on this.
- **Retry of a mirrored edit.** The decision is taken on state re-read under the group lock, never on the payload. A retried `PATCH` therefore either sees the value already applied and succeeds without writing, or sees a genuine conflict and answers `409`.
- **Sign flip on a cleared row.** The `400` answers first: a malformed direction is rejected before any lock state is consulted.
- **`amount` of zero on a linked row.** `400 VALIDATION_FAILED`, message *"amount of a transfer must not be zero"*, checked before the sign rule; writes nothing. It deliberately names neither *sign* nor *direction*, so the frontend shows it as a generic validation error rather than as a direction refusal.
- **Amount that differs only in magnitude, same sign.** A normal mirrored edit. Cleared side → `409 TRANSACTION_CLEARED`; open-ticked side → allowed, tick kept.
- **`date` moved outside the open statement's range on a ticked side.** That side is unticked, exactly as today; the counterpart is untouched even if ticked.
- **Delete of an open-ticked side.** Allowed; both ticks are dropped with their rows.
- **Delete with the counterpart's account archived.** `409 ACCOUNT_ARCHIVED` — the pair rule blocks the whole operation rather than half of it.
- **`ACCOUNT_ARCHIVED` does not say which side (known limitation, accepted).** The same code answers for the edited side's own account and for the counterpart's. On a linked row the merged frontend always renders it as *"The other side, in <counterpart>, is archived."* The frontend hides Edit / Delete on an archived account, so the own-side case is reachable only when the account is archived while the page is open, and then the message names the wrong account. Accepted as is: no new code and no side marker, so the contract stays byte for byte; #187 records the limitation.
- **Archived counterpart on a `date` / `description` / `notes` edit.** Allowed; only the edited side is checked, and an archived account accepts none of those anyway through the existing per-side rule.
- **Counterpart row missing or the `bank_transfers` row already gone.** Uniform `404` for the addressed row; if the addressed row exists but its group row does not, the pair path treats it as a data-integrity failure and answers the same uniform `404` rather than a `500` carrying detail.
- **`transfer_id` in a request body.** Rejected as an unknown field on the existing `400` path, as already specified by #182. This issue adds no way to set or clear it.
- **No events, no cross-module call.** Both accounts share one owner, so a single `InvalidatesOwner()` covers both ledgers.

### Implementation notes

- **`TransactionService.update`** loads the row owner-scoped, branches on `transferId`, and for the pair path opens one DB transaction, takes the locks in the fixed order, re-reads both rows, computes the mirror, and writes through `TransactionWriter`.
- **`TransactionService.delete`** mirrors that shape: same locks, then `#deletePair` (both rows, then the `bank_transfers` row), then commit.
- **`TransactionWriter`** gains the two pair writers. Both are single-DB-transaction units, like `BillPaymentWriter`, and neither emits an event.
- **`transaction-response.ts` is not touched.** The `transfer` field arrives with #183. This issue must not add it, or the two issues will collide on the same lines.
- **`transfer_id` stays server-owned.** It is set only by the transfer route (#183), is never accepted in a body, and the `@StrictBody()` rejection continues to cover it.
- **The `payment_generated` role branch is preserved.** Linked rows are not payment-generated (`payment_generated` stays `false`), so a `user` may edit them and only an `admin` may delete them — the existing branch needs no change, but it must be exercised by a test so a later refactor cannot silently gate linked rows as payment-generated.
- **Order of checks is load-bearing.** `404 → 400 → ACCOUNT_ARCHIVED → 403 → TRANSACTION_CLEARED → TRANSFER_COUNTERPART_CLEARED`, exactly the transaction PATCH order already documented in [Routes — Bank → Reconciliation locks on existing routes](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md) and implemented in `TransactionWriter.update`, with the new codes slotted in. Unlinked rows keep that order byte for byte.
- **Message text.** All messages are fixed static text — no exception to the reconciliation contract's rule. The merged frontend (`transferErrors.js`) builds the counterpart-named message itself from `transfer.counterpart.account_name`, keyed on the code, so the backend never needs to interpolate the account name. `TRANSFER_COUNTERPART_CLEARED`: *"The other side of this transfer is cleared — undo its statement first."* `TRANSFER_DIRECTION_FIXED`: *"A transfer's direction cannot be changed."* (it must contain *direction*: the frontend's sign-flip detection matches on code **or** message). `ACCOUNT_ARCHIVED` and `TRANSACTION_CLEARED` keep their existing fixed text; the `400` never echoes the submitted value.
- **Error codes** go in `backend/src/core/error-codes.ts` with a factory next to the existing bank conflict factories, following the reconciliation precedent (`reconciliation-conflicts.ts`). `TRANSFER_DIRECTION_FIXED` is a `400`; `TRANSFER_COUNTERPART_CLEARED` is a `409`.
- **Deadlock mapping** stays as documented: the writer's existing `mapDeadlock` maps an unexpected `ER_LOCK_DEADLOCK` / lock wait timeout to `409 CONCURRENT_UPDATE` with fixed text, never a `500`.
- **Reads.** No new query on the unlinked path. On the linked path, one extra indexed lookup by `transfer_id` — the index #182 created exists for exactly this.
- **`bank_transfers` needs no owner column.** It inherits its owner from its transactions, same pattern as `bank_bill_payments`.

### Testing

#### Unit — `transaction.service.spec.ts`

- Mirrored `amount`: editing either side sets the counterpart to the negated value.
- Sign flip → `400 TRANSFER_DIRECTION_FIXED`, nothing written.
- `date` independent: the counterpart keeps its date.
- `description` / `notes` independent per side.
- Delete-both: both transactions and the group row removed, ticks dropped with their rows.
- Each pair-rule `409`: edited side cleared → `TRANSACTION_CLEARED`; counterpart cleared → `TRANSFER_COUNTERPART_CLEARED`; both cleared → `TRANSACTION_CLEARED`; either account archived → `ACCOUNT_ARCHIVED`.
- Unchanged `amount` on a cleared pair → accepted, no counterpart write.
- `description` / `notes` on a cleared pair → accepted.
- Unlinked rows unaffected (regression): the single-row path is byte-for-byte the old one.
- `payment_generated` branch preserved: a `user` edits a linked row; a `user` delete answers `403`, an `admin` delete succeeds.
- Check order: a `400` (including `TRANSFER_DIRECTION_FIXED`) is not masked by `403` or `409`; `ACCOUNT_ARCHIVED` answers before the payment-generated `403`, as today.

#### e2e — `transfer-locks.e2e-spec.ts`

- One side ticked, one side cleared; both cleared; only the counterpart cleared.
- Untick-on-date-move per side; the counterpart's tick survives.
- Roles: `user` edits, `user` delete → `403`, `admin` deletes.
- Archived counterpart on a mirrored edit and on a delete → `409 ACCOUNT_ARCHIVED`.
- The response and error bodies match the contract the merged frontend consumes (`transfer` shape, both new codes).

#### Integration

- Two concurrent mirrored edits serialize on the `FOR UPDATE` lock of the group row; no deadlock, no lost mirror.
- A mirrored edit racing a `DELETE` of the same pair: one wins, the loser answers `404` or `409` according to the documented order, never a `500`.

Fixtures use #183's create route, as flagged in the Dependency note.

### Context

- Epic: [#86 Linked transfers](https://github.com/darthjee/ward/issues/86). This issue is #184 in its sub-issue sequence #182 → #183 → {#184, #185} → #186 → #187.
- **Dependency.** This issue builds on #182 (schema) and #183 (create route, `transfer` response field, `TransferCounterpartQuery`, `transfer-locks.ts`), **both merged**. e2e fixtures use #183's create route.
- **Already merged in `main`.** #185 (frontend transfer form) and #186 (frontend linked rows in the ledger) were built against this contract, so parity with them is an acceptance criterion, not an extension of scope.
- Out of scope: unlinking and linking existing rows (#181), bill payments as linked operations (#180), frontend (#185, #186), docs (#187).
- Reference docs: [bank/transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md), [bank/reconciliation.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation.md), [Routes — Bank](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank.md), [bank.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md).
- Deferred by the bank / organization specs of Epic #26, folded into the permanent docs by #58. Related: #29, #33.
