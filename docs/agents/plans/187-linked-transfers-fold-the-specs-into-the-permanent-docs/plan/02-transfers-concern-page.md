# Complete the transfers concern page

Extend `docs/agents/modules/bank/transfers.md` into the full concern page. Rewrite the intro
(drop "The full model page is completed by #187" and the "this page documents link / unlink"
framing) and add, before the existing *Link and unlink* sections:

- **Scope** — same owner only (Personal→Personal, org A→org A; anything else stays two manual
  transactions); allowed types `regular`, `debt`, `investment` on either side, never
  `provider_expense` (except as a bill-payment pair, see #180); sign convention −X source /
  +X destination; one currency (mismatch rejected, no conversion — #88).
- **Link model** — `bank_transfers (id, created_at, updated_at)` with no owner columns;
  nullable indexed `bank_transactions.transfer_id`, FK `ON DELETE RESTRICT` (why not
  `CASCADE`); direction from the sign; pair integrity enforced by the service in one DB
  transaction; no backfill; `transfer_id` never accepted in a body.
- **Creating a transfer** — from the source account's URL, positive magnitude, optional
  description with automatic labels, edge-case table (404 → 400 → 422 → 409) as shipped.
- **Edit and delete** — the field table (mirrored `amount`, fixed direction with its real code,
  independent `date` / `description` / `notes`, `accountId` not editable); delete-both in one
  DB transaction; `FOR UPDATE` on the transfer row; concurrency.
- **Pair rule** — the table from #86's *Reconciliation interplay* over the per-row
  [lock matrix](reconciliation.md#lock-matrix); `TRANSACTION_CLEARED` vs
  `TRANSFER_COUNTERPART_CLEARED`; archived either side on mirrored edit / delete; no role
  bypass; reconcile mode unaffected.
- **Bill payments** — one paragraph linking to [#180] and `bills/payments.md` (the payment +
  withdrawal pair, charge outside the group, `BILL_PAYMENT_TRANSACTION` on delete).
- **Roles and data sensitivity** — merge #86's roles table (create `user`, edit `user`, delete
  `admin`) with the existing link / unlink roles section; the `transfer` response field shape
  and what it deliberately omits (no account number, balance, currency).
- **Caching** — cache class `never`, owner-prefix invalidation, and the constraint (see
  step 05).
- **Performance** — the batched counterpart query (one per page, not a join inside the
  ledger window query); writes; no idle memory cost.
- **Alternatives considered** — the feature-level and link-model alternatives from #86.
- **Deferred** — recurring / scheduled transfers (the new epic from step 06), currency
  conversion (#88), moving accounts between owners (#93).

Keep the *Link and unlink*, *Validation when linking*, *Unlinking*, *Reconciliation*,
*Concurrency and locks*, *Edge cases* content; fold its roles into the merged section. Update
the *Links* list (drop the #187 entry, add the follow-up epic).

## Files to Change

- `docs/agents/modules/bank/transfers.md` — full concern page.
