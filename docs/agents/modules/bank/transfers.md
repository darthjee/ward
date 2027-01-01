# Bank — Transfers

A transfer is two transactions, on two accounts of the **same owner**, linked through one
`bank_transfers` row (`transfer_id` on both rows). The negative row is the **source**, the
positive one the **destination**. Linked rows move together: a mirrored amount, delete-both and a
pair lock over [reconciliation](reconciliation/lifecycle-and-locks.md#lock-matrix). It was delivered by the *Linked
transfers* epic ([#86](https://github.com/darthjee/ward/issues/86)); bill payments are written on
the same link model ([#180](https://github.com/darthjee/ward/issues/180)), and existing
transactions can be linked or unlinked after the fact
([#181](https://github.com/darthjee/ward/issues/181)). This page is the overview; the model and the
rules are in the [sub-docs](#sub-docs).

Per-endpoint reference: [Routes — Bank → Transfers](../../backend/routes/bank/transfers.md).
Screens: [UI — Linked transfers](ui/linked-transfers.md#linked-transfers-create-and-linked-rows).
Recurring pairs: [Scheduled transfers](transfer-schedules.md).

## Scope

- **Same owner only** — both accounts must have the exact same owner: Personal to Personal, or
  organization A to organization A. Personal to organization, and organization to organization,
  stay two independent manual transactions.
- **Account types** — `regular`, `debt` and `investment` may be either side; **`provider_expense`
  is never allowed** on a manual transfer (create or link): provider money flows through bill
  payments, and an ad-hoc transfer into a provider would bypass the bill / charge / accountant
  hand-off logic. Bill payments are the one exception, written by the payment writer (see
  [Bill payments](transfers/operations.md#bill-payments)). Examples: regular to regular, regular
  to investment, regular to debt (an extra payment towards a debt), investment to investment.
- **Sign convention** — always `-X` on the source and `+X` on the destination, as a bill payment
  writes a withdrawal (`-`) on the paying account and a payment (`+`) on the debt / provider.
  The direction comes from the sign, not from the schema.
- **One currency** — both accounts share a currency; a mismatch is rejected
  (`CURRENCY_MISMATCH`). There is no conversion (see [Deferred](#deferred)).

## Sub-docs

| Page | Contents |
|---|---|
| [Model](transfers/model.md) | `bank_transfers` and `transfer_id`, FK and pair integrity, the pair rule over the lock matrix |
| [Operations](transfers/operations.md) | Creating a transfer, mirrored edit and delete-both, bill payments, link / unlink and their validation, reconciliation |
| [Cross-cutting](transfers/cross-cutting.md) | Concurrency and locks, roles and the `transfer` field, caching, performance, edge cases |

## Scheduled transfers

A [transfer schedule](transfer-schedules.md) creates pairs through the same writer as a manual
transfer. A generated pair is an ordinary manual transfer: nothing in it depends on the schedule
afterwards.

- It is not `payment_generated`, is uncategorised and is on no statement until ticked.
- Mirrored amount, independent date and description, delete-both (`admin`), the pair lock over
  reconciliation, link and unlink all apply unchanged. The sweep never edits or deletes a pair.
- Deleting or unlinking it never causes regeneration.
- A transfer into a debt does not pay or close a bill occurrence.
- The pair gets whatever the shared writer assigns to any transfer, so a classification rule
  belongs in that one writer.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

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

- Currency conversion (transfers between currencies): [#88](https://github.com/darthjee/ward/issues/88)
- Moving an account between owners: [#93](https://github.com/darthjee/ward/issues/93)
- Cross-account reconciliation: each side reconciles against its own statement; the counterpart
  only shows as a marker.

## Links

- Linked transfers epic: [#86](https://github.com/darthjee/ward/issues/86)
- Link / unlink: [#181](https://github.com/darthjee/ward/issues/181)
- Bill payments on the link model: [#180](https://github.com/darthjee/ward/issues/180)
- Recurring / scheduled transfers: [#228](https://github.com/darthjee/ward/issues/228)
