# Permanent docs

Document the delivered contract in the permanent docs listed by the issue, following the
[spec](../../../specs/per-transaction-bill-link/README.md) (model, api, lifecycle, security).
The frontend presentation (`modules/bank/ui.md`) is left to #407 / #408.

## Files to Change

- `docs/agents/backend/routes/bank/transactions.md`: `bill` in the response shape, ledger
  example, affected routes, resolution, owner scoping and batched query.
- `docs/agents/backend/routes/bank/transfers.md`: both sides answer `bill: null`.
- `docs/agents/modules/bank/transactions.md`: derived read-only link, no new column, lookup by
  transaction id, lifecycle table.
- `docs/agents/modules/bank/bills.md`: the read-only transaction projection; bill storage is
  unchanged.
- `docs/agents/modules/bank/bills/payments.md`: every bill-generated side carries the link
  (card statements excepted).
