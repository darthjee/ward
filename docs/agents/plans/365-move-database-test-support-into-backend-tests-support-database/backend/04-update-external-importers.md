# Update external importers in Auth and Bank

Update the 15 integration specs outside `tests/database/` that import the harness. Depth does not change because the new folder is the same depth as the old one, so only the path segment changes (`database/integration/` becomes `support/database/integration/`, and `database/integration/support/` becomes `support/database/integration/`).

- `backend/tests/auth/sessions/session.service/session.service.integration-spec.ts` (line 6)
- `backend/tests/auth/sessions/token-rotation.integration-spec.ts` (line 8)
- `backend/tests/bank/accountant/accountant-charges.query/accountant-charges.integration-spec.ts` (line 7)
- `backend/tests/bank/bills/bill-payments.races.integration-spec.ts` (line 11)
- `backend/tests/bank/bills/bill-payments.writes.integration-spec.ts` (line 10)
- `backend/tests/bank/calendar/bills-calendar.integration-spec.ts` (line 14)
- `backend/tests/bank/provider-bills/provider-bills-summary.query/provider-bills-summary.integration-spec.ts` (line 5)
- `backend/tests/bank/provider-bills/provider-bills.integration-spec.ts` (line 10)
- `backend/tests/bank/reconciliations/reconciliation.balances.integration-spec.ts` (line 9)
- `backend/tests/bank/reconciliations/reconciliation.query.integration-spec.ts` (line 7)
- `backend/tests/bank/transactions/ledger.query/ledger.integration-spec.ts` (line 8)
- `backend/tests/bank/transactions/payment-generated.query/payment-generated.integration-spec.ts` (line 8)
- `backend/tests/bank/transfer-links/transfer-links.integration-spec.ts` (line 17)
- `backend/tests/bank/transfers/transfer-counterpart.query/transfer-counterpart.integration-spec.ts` (line 9)
- `backend/tests/bank/transfers/transfer-pair.integration-spec.ts` (line 15)

Reorder import lines where ESLint's alphabetized `import/order` requires it. Change nothing else in these files.

## Files to Change
- `backend/tests/auth/sessions/session.service/session.service.integration-spec.ts` — import path
- `backend/tests/auth/sessions/token-rotation.integration-spec.ts` — import path
- `backend/tests/bank/**/*.integration-spec.ts` — 13 files, import paths to the harness
