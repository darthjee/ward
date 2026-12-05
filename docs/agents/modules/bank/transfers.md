# Bank — Transfers

A transfer is two transactions, on two accounts of the same owner, linked through one
`bank_transfers` row (`transfer_id` on both rows). The negative row is the **source**, the
positive one the **destination**. The link model, its pair rules (mirrored amount, delete-both,
`TRANSFER_COUNTERPART_CLEARED`) and creating a new transfer come from the *Linked transfers* epic
([#86](https://github.com/darthjee/ward/issues/86): #182–#186); this page documents **linking
and unlinking existing transactions** ([#181](https://github.com/darthjee/ward/issues/181)).
The full model page is completed by [#187](https://github.com/darthjee/ward/issues/187).

Per-endpoint reference: [Routes — Bank → Transfers](../../backend/routes/bank/transfers.md).

## Link and unlink

- **Link** — from a transaction on one account (the **path** row), the user names a counterpart
  transaction on another account of the same owner. Both become one linked transfer with #86's
  semantics. Linking is always an explicit user action: no heuristic, automatic or bulk linking
  (false positives would mirror edits and delete both rows).
- **Unlink** — from either side of a manual transfer. Sets `transfer_id = NULL` on both rows and
  deletes the `bank_transfers` row, in one DB transaction (no orphan transfer rows). Both rows stay
  as ordinary, independent transactions.
- **Nothing else changes** — amounts, dates, descriptions, notes and reconciliation ticks are
  untouched in both directions. Dates may differ (real transfers land days apart) and descriptions
  may disagree; there is no automatic "Transfer to …" relabelling and no amount fix-up.
- **Direction** comes from the signs; the body carries no direction.
- **Link → unlink → link again** is allowed; each link creates a new `bank_transfers` row.
- **Bill payments** ([#180](https://github.com/darthjee/ward/issues/180)) are linked by the
  payment writer, not by these routes: a payment-generated row can be neither linked nor unlinked
  here (taking a bill pair apart is the Undo flow). See
  [Bills → Payments](bills/payments.md#paying-skipping-and-undoing).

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
- linking a cleared row to an uncleared one adds the protection: #86's pair rule then blocks
  mirrored amount edits and delete-both from the uncleared side (`409
  TRANSFER_COUNTERPART_CLEARED`);
- unlinking a cleared pair drops only the pair rule; each row keeps its own per-row lock;
- open ticks are kept on both sides.

## Concurrency and locks

All in one DB transaction (`TransferLinkWriter`), wrapped in `mapDeadlock` (lock timeout /
deadlock → `409 CONCURRENT_UPDATE`), following #184's lock order:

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
  #184's mirrored PATCH / delete-both writer takes), then both rows, and re-checks
  payment-generated and the link state under the locks. Whichever of unlink and a
  mirrored PATCH / delete-both runs second sees the new state: unlinked → ordinary PATCH; deleted
  → `404`.

## Roles and data sensitivity

- Link and unlink need `user` — like editing a transaction, they change no ledger value and both
  rows belong to the same owner. Deleting a linked row still needs `admin`, so linking grants no
  delete power.
- Personal records: owner only. Too-low role → uniform `403`; miss → uniform `404`; Ward's
  global `is_admin` sees nothing.
- No new read route; the link response reuses #183's create shape and the `transfer` ledger field.

## Edge cases

- **Moving an account between owners** ([#93](https://github.com/darthjee/ward/issues/93)) must
  block or unlink linked rows; unlink now exists, so #93 can offer it.
- **Existing manual pairs** (recorded before #86) stay unlinked until the user links them; there
  is no backfill.

## Links

- Linked transfers epic: [#86](https://github.com/darthjee/ward/issues/86)
- Link / unlink: [#181](https://github.com/darthjee/ward/issues/181)
- Bill payments on the link model: [#180](https://github.com/darthjee/ward/issues/180)
- Transfer docs: [#187](https://github.com/darthjee/ward/issues/187)
