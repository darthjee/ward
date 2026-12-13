# Reduce `transfers.md` to an index

Rewrite `docs/agents/modules/bank/transfers.md` so it keeps only the overview and points to the
sub-docs, mirroring `reconciliation.md` / `bills.md`.

- Keep the intro paragraph and the routes / screens lines (1–13) unchanged; add one sentence that
  this page is the overview and the rules are in the [sub-docs](#sub-docs).
- Keep `## Scope` unchanged, except `[Bill payments](#bill-payments)` →
  `[Bill payments](transfers/operations.md#bill-payments)`. `[Deferred](#deferred)` stays (Deferred
  remains in the index).
- Add `## Sub-docs` after Scope, a table:

  | Page | Contents |
  |---|---|
  | [Model](transfers/model.md) | `bank_transfers` and `transfer_id`, FK and pair integrity, the pair rule over the lock matrix |
  | [Operations](transfers/operations.md) | Creating a transfer, mirrored edit and delete-both, bill payments, link / unlink and their validation, reconciliation |
  | [Cross-cutting](transfers/cross-cutting.md) | Concurrency and locks, roles and the `transfer` field, caching, performance, edge cases |

- Keep `## Alternatives considered`, `## Deferred` and `## Links` unchanged.
- Remove every section moved by steps 01–03.

## Files to Change
- `docs/agents/modules/bank/transfers.md` — reduced to intro, scope, sub-docs table, alternatives,
  deferred, links.
