# Write paths and mark clearing

Order of checks: DTO 400, account / transaction 404, role 403, category 422, then any 409
(including the DB-level conflicts).

- `create`: resolve the account (404), parse the amount (400), check the category (422), then the
  archived-account 409. This means an archived account with a bad amount now answers 400.
- `update`: check the category right after `assertMayEdit` (403). Editability is otherwise
  unchanged: allowed on cleared and open-ticked rows, archived accounts read-only,
  payment-generated rows need `admin`.
- Wrap the writes in `mapMissingCategory` (category deleted between check and write).
- Add `categoryId` to `TransactionEdit` / `editOf`, and apply it in `applyEdit`.
- Replace `clearMarkOnPayment`. On provider-expense accounts clear the mark when the amount's sign
  flips, or when the amount or category actually changes and the result is neither a charge nor a
  refund. Compare values, not presence: forms resend every field, and an unchanged resend must
  keep the mark, even on a row whose category `kind` was changed later.
- Pass the category kind to `serializeTransaction` in every caller. It must be looked up even when
  `category_id` was not sent. Add a `categoryKindOf(manager, transaction)` helper. Linking
  existing transactions (`transfer-link.writer.ts`) may involve categorised rows; newly created
  transfer rows have no category.
- Transfer and bill-payment creation routes do not accept a category.

## Files to Change
- `backend/src/bank/transactions/transaction.service.ts` — `CategoryService`, order, `editOf`, FK mapping
- `backend/src/bank/transactions/transaction-edit-rules.ts` — apply category, mark clearing, kind helper
- `backend/src/bank/transactions/transaction.writer.ts` — pass the kind
- `backend/src/bank/transfers/transfer-pair.writer.ts` — pass the kind
- `backend/src/bank/transfers/transfer.writer.ts` — pass `null` as the kind
- `backend/src/bank/transfer-links/transfer-link.writer.ts` — pass each side's kind
