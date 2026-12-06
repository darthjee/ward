# Cross-references in the module pages

Replace every stale "deferred to #86" statement with links to the transfers page.

- `modules/bank.md`: add a `Transfer | bank_transfers | ...` row to the Entities table (group id
  of linked transactions; `bank_transactions.transfer_id` FK `ON DELETE RESTRICT`; no owner
  columns); reword the index row for `bank/transfers.md` to cover the whole page (scope, link
  model, create, mirrored edit / delete-both, pair rule, link / unlink). Routes paragraph is
  already accurate; Module shape needs no change unless step 01 finds otherwise (the "No
  events ... in-module call" bullet may mention transfers too).
- `modules/bank/transactions.md`: replace the "Deferred: *Linked transfers* (#86)" note with a
  line linking to [Transfers](transfers.md) (keep #87 and #96); drop the `Linked transfers`
  entry from *Deferred*; optionally mention the `transfer` field next to `reconciliation` /
  `payment_generated`.
- `modules/bank/reconciliation.md`: add a *Pair rule (linked transfers)* paragraph right after
  the Lock matrix bullets, linking to `transfers.md#...`; update the out-of-scope line
  (linked transfers are now handled by the pair rule; each side still reconciles against its own
  statement — cross-account reconciliation stays out); drop or reword the Deferred entry.
- `modules/bank/bills/payments.md` (lines ~98–99) and `modules/bank/bills.md`: make the
  bill-payment note point at [Transfers](../transfers.md) and #180 as shipped, with no "deferred"
  wording.
- `modules/bank/ui.md`: add a *Linked transfers: create and linked rows* section next to the
  existing link / unlink one: the Transfer shortcut-bar entry and form (destination select,
  fields, errors, `useCan` gating), the ⇄ `<counterpart>` marker with "(archived)" linking to
  the counterpart account, the read-only In / Out toggle, the amount hint, amount / Delete
  locked when either side is cleared, the delete-both confirmation and the
  `TRANSFER_COUNTERPART_CLEARED` message — exactly as found in step 01.

## Files to Change

- `docs/agents/modules/bank.md` — Entities row, index row.
- `docs/agents/modules/bank/transactions.md` — deferred note and Deferred list.
- `docs/agents/modules/bank/reconciliation.md` — pair rule, out-of-scope line, Deferred list.
- `docs/agents/modules/bank/bills/payments.md` — bill-payment note.
- `docs/agents/modules/bank/bills.md` — only if a stale #86 reference is found.
- `docs/agents/modules/bank/ui.md` — create form, marker, locks.
