# Linked-row amount rules in the service

Make `TransactionService.update` branch on the row it already pre-reads, so the `400`s for linked
rows answer before any lock-dependent check. A `409` must never mask a `400`.

- Keep the result of `#findTransaction(account, transactionId)` (today it is discarded). Its
  uniform 404 is unchanged.
- **`row.transferId === null`**: the existing path, byte for byte. That covers the
  `parseAmountInput` call with `AMOUNT_RULES` (`nonZero: true`, giving `BAD_REQUEST` "amount must
  not be zero") and `writer.update(...)`.
- **`row.transferId !== null`**:
  1. When `dto.amount` is present, parse it **without** `nonZero`, so the generic zero message
     cannot answer first. Every other parse error stays as it is.
  2. If the parsed amount is zero, throw `transferZeroAmount()`.
  3. If its sign differs from `row.amount`'s stored sign, throw `transferDirectionFixed()`.
  4. Delegate to `TransferPairWriter.update(owner, accountId, row, edit)` (step 04). Pass the
     pre-read `transferId` so the writer can detect a concurrent relink.
- Keep the public signatures. `TransactionService.update(owner, accountId, transactionId, dto)`
  and `delete(owner, accountId, transactionId)` do not change.
- `delete` stays unchanged in the service. Linked-row detection on delete happens in the writer
  (step 05), so unlinked deletes gain no query.
- Unit specs in `transaction.service.spec.ts`:
  - Sign flip on either side answers `400 TRANSFER_DIRECTION_FIXED` and writes nothing.
  - Zero on a linked row answers `400 VALIDATION_FAILED` "amount of a transfer must not be zero",
    and the message contains neither "sign" nor "direction".
  - Zero on an unlinked row still answers the old `BAD_REQUEST` "amount must not be zero".
  - A sign flip on a cleared row or on an archived account still answers `400` (the 400 wins).
  - Unlinked regression: same writer call, and no extra repository reads.

## Files to Change

- `backend/src/bank/transaction.service.ts` — keep the pre-read row and add the linked-row
  branch (zero and sign rules, delegation to the pair writer).
- `backend/src/bank/bank.module.ts` — make sure `TransferPairWriter` is a provider (shared with
  step 04).
- `backend/src/bank/tests/transaction.service.spec.ts` — add the new cases, and wire
  `TransferPairWriter` into `setup()`.
