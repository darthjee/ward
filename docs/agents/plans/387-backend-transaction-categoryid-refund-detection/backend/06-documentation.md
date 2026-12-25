# Documentation

These files live under `docs/agents/` (architect scope); they are updated with this change.

- `provider-expense.md`: what counts, rewrite the "Refunds: not exported" section and the "a
  payment is never marked" wording, marking and clearing rules. Record the accepted trade-off: a
  positive payment tagged with an expense-kind category is treated as a refund.
- `categories.md` and the Categories section of `transactions.md`: assignment is now exposed.
- Route docs: the `category_id` field, 422 `CATEGORY_NOT_FOUND`, mark presence and the hand-off
  rules.

## Files to Change
- `docs/agents/modules/bank/provider-expense.md`
- `docs/agents/modules/bank/categories.md`
- `docs/agents/modules/bank/transactions.md`
- `docs/agents/backend/routes/bank/transactions.md`
- `docs/agents/backend/routes/bank/accountant.md`
- `docs/agents/backend/routes/bank/categories.md`
