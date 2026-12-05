# Transfer link writer (link and unlink)

`TransferLinkWriter` in the lazy module, every operation wrapped in
`mapDeadlock(() => repo.manager.transaction(...))`.

Lock order is #184's: accounts ascending id → `bank_transfers` row → transaction rows ascending id.

**link(owner, accountId, transactionId, counterpartId)** — in this order:
1. Unlocked reads: the path account (owner filter; miss or `provider_expense` → uniform 404), the
   path transaction on it (miss → 404), and the counterpart transaction's `accountId` (miss → 422
   `TRANSACTION_NOT_FOUND`).
2. Lock both accounts in **ascending account id** (path `FOR UPDATE` via `lockAccount`, counterpart
   share-locked); re-check the path account under its lock (gone → 404).
3. Resolve the counterpart against its locked account (step 02) → 422s.
4. `a.amount !== -b.amount` (bigint) → 422 `TRANSFER_AMOUNT_MISMATCH`.
5. Path account archived → 409 `ACCOUNT_ARCHIVED`.
6. `lockPairRows` (`transfer-locks.ts`; `lockTransactions` already selects `transferId`), then
   re-check (rows gone → 404 / 422 as above; amount re-checked): payment-generated
   (`PaymentGeneratedQuery`) → 409 `TRANSACTION_NOT_LINKABLE` `payment_generated`, then `transferId`
   set → `already_linked` — self first, then counterpart.
7. Insert a `bank_transfers` row, set `transfer_id` on both rows. Touch nothing else (amount, date,
   description, notes, `reconciliationId` unchanged). Return the `{ id, source, destination }`
   transfer (negative row = source) via #183's serializer.

Note: path 404 precedes the body 400 only in the sense already produced by `parseId` + pipes; keep the
existing behaviour.

**unlink(owner, accountId, transactionId)**:
1. Unlocked reads: path account (owner filter; `provider_expense` → 404), path transaction (miss →
   404). Payment-generated → 409 `TRANSACTION_NOT_LINKABLE` `payment_generated` / `self`.
   `transferId` null → 409 `TRANSACTION_NOT_LINKED`. Find the counterpart row (as
   `TransferPairWriter#findCounterpart`).
2. `lockPairAccounts` (both, ascending; **no archived check**), then `lockTransfer` (gone — raced with
   delete-both → 404), then `lockPairRows`; re-check `transferId` under the lock (now null →
   `TRANSACTION_NOT_LINKED`).
3. Set `transfer_id = NULL` on both, delete the transfer row. Ticks and all other fields untouched.

Unit specs: happy paths; each validation row 1–8; all-or-nothing on failure (no transfer row, no
`transfer_id` left set); unlink nulls both and deletes the transfer row; ticks kept; reconciliation
states (cleared/open-ticked on either side) allowed for both operations; link → unlink → link creates a
new transfer row.

## Files to Change
- `backend/src/bank/transfer-link.writer.ts` — new writer
- `backend/src/bank/transfer-locks.ts` — reuse `lockPairAccounts` / `lockTransfer` / `lockPairRows` (add a mixed-mode account lock helper only if needed)
- `backend/src/bank/tests/support/in-memory-bank-repos.ts` — support transfer lookup/delete and row locks as needed
- `backend/src/bank/tests/transfer-link.writer.spec.ts` — writer spec
