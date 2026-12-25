# Refund predicate, DTOs and responses

- New `bank/hand-off.ts`: `isRefund(amount, kind)` (positive and `expense`) and
  `isHandOffRow(amount, kind)` (charge or refund). Every place that decides this uses it.
- Both transaction DTOs accept `category_id?: number | null`
  (`@IsOptional() @IsInt() @Min(1) @Max(MAX_ID)`). `null` clears, omitted leaves it unchanged.
  Services map it to `categoryId` by hand, as for the other fields.
- Every transaction response and ledger row returns `category_id`. Serialize
  `transaction.categoryId ?? null`, since freshly saved rows may not carry the property.
- `handOffMark(account, amount, sentAt, categoryKind)`: on provider-expense accounts the
  `sent_to_accountant_at` key is present for charges, refunds and any already-marked row, and
  absent otherwise.
- Make the category kind a required argument of `serializeTransaction`, so the compiler flags
  every caller (the callers are updated in step 03).
- Ledger raw SQL: select `category_id`, `LEFT JOIN bank_categories` for `kind` (by primary key)
  and add both fields to `RawLedgerRow` / `LedgerRow`.

## Files to Change
- `backend/src/bank/hand-off.ts` — new predicate
- `backend/src/bank/transactions/dto/create-transaction.dto.ts` — `category_id`
- `backend/src/bank/transactions/dto/update-transaction.dto.ts` — `category_id`
- `backend/src/bank/transactions/transaction-response.ts` — field and mark presence
- `backend/src/bank/transactions/ledger.query.ts` — column and join
- `backend/src/bank/entities/transaction.entity.ts` — refresh the "not exposed" and mark comments
