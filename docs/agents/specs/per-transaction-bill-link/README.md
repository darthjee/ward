# Spec: per-transaction bill link

- **Status:** Ready
- **Origin:** #140
- **Folded by:** #408

A ledger transaction created by a bill payment can be traced back to the bill or debt occurrence
that produced it. Bank module only.

## Purpose

`bank_bill_payments` already records which transactions each payment created, but clients only
see `payment_generated`. This spec is the one contract the backend (#405) and the frontend (#407)
build against.

## Product decision

- The link is **derived** from the existing BillPayment rows and is **read-only**.
- Every side of a payment (payment, withdrawal and optional charge) shows the same source.
- There are three source kinds: `provider_bill`, `bill` and `debt`.
- No new column, table, migration, route, module or event.

## Scope

In scope: the source of truth, the response shape, the lifecycle, ownership, caching, the tests
and the client presentation rules.

Out of scope: manual assignment or unassignment, retroactive linking of hand-entered
transactions, ledger filtering or search by bill, a bill sub-ledger, a bill object on the
accountant charges list, credit-card statement links (see [Future epics](#future-epics)) and
per-bill archive (#141).

## Parts

- [model.md](model.md): source of truth, source resolution and migration result (#405).
- [api.md](api.md): response shape, affected routes and client presentation (#405, #407).
- [lifecycle.md](lifecycle.md): what edit, delete, undo and source changes do to the link (#405,
  #407).
- [security.md](security.md): ownership, errors, data sensitivity, caching and queries (#405).
- [testing.md](testing.md): test matrix and acceptance criteria (#405, #407).

## Fold map

| Part / section | Destination |
| --- | --- |
| hub: Purpose, Scope | `drop` |
| hub: Product decision | `docs/agents/modules/bank/transactions.md` |
| hub: Future epics | `drop` (epics are created at fold time) |
| `model.md` | `docs/agents/modules/bank/transactions.md` and `docs/agents/modules/bank/bills/payments.md` |
| `api.md` | `docs/agents/backend/routes/bank/transactions.md` and `docs/agents/modules/bank/ui.md` (client presentation) |
| `lifecycle.md` | `docs/agents/modules/bank/transactions.md` and `docs/agents/modules/bank/bills.md` |
| `security.md` | `docs/agents/backend/routes/bank/transactions.md` |
| `testing.md` | `drop` (delivery notes) |

## Future epics

- **Bill link for credit-card statement payments.** Card statement payments are BillPayment rows
  too (delivered by #91), but their two transactions return `bill: null` here. The epic decides
  the kind name (the calendar already uses `credit_card`), the `id` and `description` (the card
  account) and the client route. It must keep the derived, read-only model of
  [model.md](model.md) and the join on the account type.

## Reference

- [Issue #406](https://github.com/darthjee/ward/issues/406)
- [Epic #140](https://github.com/darthjee/ward/issues/140)
- [Issue #405](https://github.com/darthjee/ward/issues/405), [#407](https://github.com/darthjee/ward/issues/407), [#408](https://github.com/darthjee/ward/issues/408)
- [Bank: Bills, payments](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/payments.md)

## Required tests

See [testing.md](testing.md).
