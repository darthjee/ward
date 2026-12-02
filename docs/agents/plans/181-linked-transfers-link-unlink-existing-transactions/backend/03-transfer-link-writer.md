# Transfer link writer (link and unlink)

`TransferLinkWriter` in the lazy module, every operation wrapped in
`mapDeadlock(() => repo.manager.transaction(...))`.

**link(owner, accountId, transactionId, counterpartId)** — in this order:
1. Lock the path account (owner filter; miss or `provider_expense` → uniform 404); load the path
   transaction on it (miss → 404).
2. Resolve the counterpart (step 02) → 422s.
3. `a.amount !== -b.amount` (bigint) → 422 `TRANSFER_AMOUNT_MISMATCH`.
4. Path account archived → 409 `ACCOUNT_ARCHIVED`.
5. Lock both transaction rows `FOR UPDATE` in ascending id order (extend
   `ReconciliationQuery.lockTransactions` to also select `transferId`, or a dedicated query), then
   re-check: `transferId` set → 409 `TRANSACTION_NOT_LINKABLE` `already_linked` (self first, then
   counterpart); payment-generated (`PaymentGeneratedQuery`) → `payment_generated`.
6. Insert a `bank_transfers` row, set `transfer_id` on both rows. Touch nothing else (amount, date,
   description, notes, `reconciliationId` unchanged). Return the `{ id, source, destination }`
   transfer (negative row = source) via #183's serializer.

Note: path 404 precedes the body 400 only in the sense already produced by `parseId` + pipes; keep the
existing behaviour.

**unlink(owner, accountId, transactionId)**:
1. Lock the path account (owner filter; `provider_expense` → 404). **No archived check.**
2. Lock the path transaction `FOR UPDATE` (miss → 404). Payment-generated → 409
   `TRANSACTION_NOT_LINKABLE` `payment_generated` / `self`. `transferId` null → 409 `TRANSACTION_NOT_LINKED`.
3. Lock the `bank_transfers` row `FOR UPDATE` (same lock as #184's writer); if gone (raced with
   delete-both) → 404. Lock both rows ascending, set `transfer_id = NULL` on both, delete the
   transfer row. Ticks and all other fields untouched.

Unit specs: happy paths; each validation row 1–8; all-or-nothing on failure (no transfer row, no
`transfer_id` left set); unlink nulls both and deletes the transfer row; ticks kept; reconciliation
states (cleared/open-ticked on either side) allowed for both operations; link → unlink → link creates a
new transfer row.

## Files to Change
- `backend/src/bank/transfer-link.writer.ts` — new writer
- `backend/src/bank/reconciliation.query.ts` — possibly select `transferId` in `lockTransactions`
- `backend/src/bank/tests/support/in-memory-bank-repos.ts` — support transfer lookup/delete and row locks as needed
- `backend/src/bank/tests/transfer-link.writer.spec.ts` — writer spec
