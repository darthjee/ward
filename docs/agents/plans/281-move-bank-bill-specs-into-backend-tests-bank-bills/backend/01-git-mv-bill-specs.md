# Pure rename with git mv
Create `backend/tests/bank/bills/` and `git mv` each of the 15 specs into it, with no content change. Commit this alone (e.g. `test(backend): Move bill specs into tests/bank/bills (issue #281)`) so review shows 100% renames. The suite is expected to fail to compile between this commit and the next; that is fine, as in #291.

Before moving, record the baseline from `main`: `docker-compose run --rm ward_tests yarn coverage` (number of test suites, tests, and coverage percentages).

## Files to Change
- `backend/tests/bank/bill-conflicts.spec.ts` → `backend/tests/bank/bills/bill-conflicts.spec.ts`
- `backend/tests/bank/bill-history.spec.ts` → `backend/tests/bank/bills/bill-history.spec.ts`
- `backend/tests/bank/bill-payment-transfers.e2e-spec.ts` → `backend/tests/bank/bills/bill-payment-transfers.e2e-spec.ts`
- `backend/tests/bank/bill-payment-undo-locks.e2e-spec.ts` → `backend/tests/bank/bills/bill-payment-undo-locks.e2e-spec.ts`
- `backend/tests/bank/bill-payment.writer.spec.ts` → `backend/tests/bank/bills/bill-payment.writer.spec.ts`
- `backend/tests/bank/bill-payment.writer.undo-locks.spec.ts` → `backend/tests/bank/bills/bill-payment.writer.undo-locks.spec.ts`
- `backend/tests/bank/bill-payments.history.e2e-spec.ts` → `backend/tests/bank/bills/bill-payments.history.e2e-spec.ts`
- `backend/tests/bank/bill-payments.pay-races.e2e-spec.ts` → `backend/tests/bank/bills/bill-payments.pay-races.e2e-spec.ts`
- `backend/tests/bank/bill-payments.pay.e2e-spec.ts` → `backend/tests/bank/bills/bill-payments.pay.e2e-spec.ts`
- `backend/tests/bank/bill-payments.per-bill.e2e-spec.ts` → `backend/tests/bank/bills/bill-payments.per-bill.e2e-spec.ts`
- `backend/tests/bank/bill-payments.undo.e2e-spec.ts` → `backend/tests/bank/bills/bill-payments.undo.e2e-spec.ts`
- `backend/tests/bank/bills.crud.e2e-spec.ts` → `backend/tests/bank/bills/bills.crud.e2e-spec.ts`
- `backend/tests/bank/bills.not-found.e2e-spec.ts` → `backend/tests/bank/bills/bills.not-found.e2e-spec.ts`
- `backend/tests/bank/bills.races.e2e-spec.ts` → `backend/tests/bank/bills/bills.races.e2e-spec.ts`
- `backend/tests/bank/bills.update.e2e-spec.ts` → `backend/tests/bank/bills/bills.update.e2e-spec.ts`
