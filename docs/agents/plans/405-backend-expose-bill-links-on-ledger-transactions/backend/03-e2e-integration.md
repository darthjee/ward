# E2E and MySQL integration coverage

Write these specs before wiring step 2; they fail until it is done.

E2E needs an in-memory `BillLinkQuery` (same class name and constructor injection, same
resolution function as production), swapped in with `jest.mock` in every bank e2e spec that
reaches a payment-generated row, as done for `PaymentGeneratedQuery`.

E2E cases:

- recurring, one-off and debt payments: payment, withdrawal and charge rows show the same link;
- `null` for card statement, ordinary and skipped; no `bill` key on `opening`;
- POST transaction, `transfers.json` and transfer link answer `null`; PATCH answers the link;
- charge delete keeps the other two; undo leaves no linked row; pair DELETE stays `409`;
- archived and off-schedule sources stay linked; a one-off due date edit moves `due_date`, a
  recurring schedule edit does not; a rename shows the new `description`;
- reconciliation-cleared rows and accountant-sent charges keep `bill`;
- personal and organization isolation, including a foreign BillPayment referencing the row; the
  existing `403` / `404` behaviour is unchanged.

MySQL integration (`bill-link.integration-spec.ts`): the real joins for the three kinds and three
columns, a withdrawal on the paying account, owner isolation, the mismatched ProviderBill, and one
batched call for a page of ids. `bank-seed.ts` currently inserts only `regular` accounts and
one-off bills, so extend it or insert the other shapes in the spec.

## Files to Change

- `backend/tests/support/bank/in-memory/in-memory-bill-link.query.ts` (new)
- `backend/tests/bank/transactions/transactions.bill-link.e2e-spec.ts` (new)
- `backend/tests/bank/transactions/bill-link.query/bill-link.integration-spec.ts` (new)
- `backend/tests/bank/**/*.e2e-spec.ts` (mock line and `bill` key where affected)
- `backend/tests/support/database/integration/bank-seed.ts` (if extended)
