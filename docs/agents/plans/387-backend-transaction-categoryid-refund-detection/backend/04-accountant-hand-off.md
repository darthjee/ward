# Accountant hand-off

- Preview: `LEFT JOIN bank_categories` and replace `t.amount < 0` with
  `t.amount < 0 OR (t.amount > 0 AND c.kind = 'expense')` (parenthesised). The response shape and
  the `charges` envelope key are unchanged, refunds are exported positive, and the 1000-row cap
  counts them. An archived expense category still makes a refund.
- `resolveForUpdate`: join the category, keep `FOR UPDATE OF t`, add `categoryKind` to
  `ResolvedMarkRow`.
- `mark-sent`: provider-expense, `for_accountant`, charge or refund; anything else stays 400.
- `mark-unsent`: provider-expense, and charge, refund or already marked. A marked row does not
  need to be `for_accountant`; unmarked rows keep today's `for_accountant` behaviour.
- Check the existing specs before changing the `assertMarkable` error messages.

## Files to Change
- `backend/src/bank/accountant/accountant-charges.query.ts` — joins, predicate, row type
- `backend/src/bank/accountant/accountant.service.ts` — markable rules
