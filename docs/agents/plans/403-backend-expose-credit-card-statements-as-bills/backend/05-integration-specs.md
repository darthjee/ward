# Integration specs

Against the MySQL test database:

- Closing-balance query: opening anchor, backfilled and after-closing dates, several cards in one call.
- Concurrent pays on the same card and due date: one succeeds, one gets 409, no partial ledger rows.
- Undo of a cleared or ticked card pair follows the reconciliation lock rules.

## Files to Change
- `backend/tests/bank/bills/card-statement-balances.query/card-statement-balances.integration-spec.ts` (new)
- `backend/tests/bank/bills/bill-payments.races.integration-spec.ts`
- `backend/tests/bank/bills/bill-payments.writes.integration-spec.ts`
- `backend/tests/support/database/integration/bank-seed.ts` (if a card seed helper is missing)
