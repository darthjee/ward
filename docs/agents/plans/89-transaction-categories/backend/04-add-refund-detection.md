# Add refund detection to the accountant hand-off

Extend the provider-expense accountant preview so a payment (positive transaction) tagged with
an `expense`-kind category is treated as a refund: included in the preview/export, with its
`amount` returned **negative** — the stored `bank_transactions.amount` itself is never touched,
only the preview/response row's amount is sign-flipped. The CSV itself is built client-side from
exactly the previewed rows (no backend CSV route), so this change is entirely about what the
preview JSON contains and what sign its `amount` carries.

- `backend/src/bank/accountant/accountant-charges.query.ts` (`previewSql()`): currently selects
  only `t.amount < 0` (charges) from `forAccountant` provider-expense accounts. Add a
  `LEFT JOIN bank_categories c ON c.id = t.category_id` and widen the `WHERE` to also select
  positive-amount transactions whose joined category has `kind = 'expense'`. Add `kind` to the
  raw row / `AccountantChargeRow` mapping (this class builds every query as raw SQL via
  `transactionRepository.query(...)` / `manager.query(...)`, with no TypeORM relation/join
  anywhere today — follow that same raw-SQL-only pattern for the join, not a TypeORM
  `leftJoinAndSelect`).
- `backend/src/bank/accountant/accountant.service.ts` (`preview()` → private `serializeCharge()`
  function, `formatAmount(row.amount, row.currency)`): flip the sign for a refund row (positive
  amount + `expense`-kind category) here if `previewSql()` doesn't already return the negated
  minor-unit amount — pick exactly one layer to do the sign flip, not both.
- **Mark-sent / mark-unsent extended to refund rows** (necessary consequence of adding refund
  rows to the preview, not separately spelled out by the issue but required for "mark as sent"
  to keep working on every previewed row, since it posts exactly the previewed ids): the private
  `isHandOffCharge()` function in `accountant.service.ts` currently rejects any
  `row.amount >= 0n`; widen it to also accept a positive amount when the row's category `kind`
  is `expense`. `accountant-charges.query.ts`'s `resolveForUpdate()` SQL has the matching
  hard-exclusion of positive amounts for `mark-sent` — widen it the same way. For `mark-unsent`,
  keep accepting payments and other account types as already-invalid (per the existing 400), but
  make sure a refund row that *was* marked sent can still be unmarked.
- No change to the stored transaction, to `sentToAccountantAt`'s general edit-keeps-the-mark
  behavior, or to the CSV-building logic itself (frontend, unchanged) — the sign flip happens
  only in the preview/export row the frontend already consumes verbatim.

## Files to Change

- `backend/src/bank/accountant/accountant-charges.query.ts` — join `bank_categories`, widen
  `previewSql()` and `resolveForUpdate()` to include/accept refund rows.
- `backend/src/bank/accountant/accountant.service.ts` — sign-flip a refund row's amount in
  `serializeCharge()` (if not already negated by the query); widen `isHandOffCharge()` to accept
  refund rows for mark-sent / mark-unsent.
