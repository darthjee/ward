# Split BillPaymentWriter unit spec
`bill-payment.writer.spec.ts` (495 lines) has:
- lines 1–111: the `TARGET`/`PAID` constants and a `fakeDatabase(failOn?, error?)` fake manager of about 88 lines
- `describe('BillPaymentWriter')`, containing:
  - about 17 top-level its
  - a nested `undo under the reconciliation locks` describe, lines 315–449, with local `paid()`/`codeOf()` helpers and 10 its
  - `rethrows other errors untouched`
- `describe('paymentCommand')` (2) and `describe('paymentDescription')` (2)

Steps:
1. Create `support/bill-payment-writer.fake-database.ts` (about 110 lines, with JSDoc). It exports `fakeDatabase`, `TARGET` and `PAID`, moved verbatim.
2. Keep in `bill-payment.writer.spec.ts`: the top-level BillPaymentWriter its, the rethrow case, `paymentCommand` and `paymentDescription`. It imports from the new support file. Target is about 260 lines.
3. Move to the new `bill-payment.writer.undo-locks.spec.ts`: the `undo under the reconciliation locks` describe with its local helpers, wrapped in `describe('BillPaymentWriter')`. Target is about 150 lines.

No production class split is needed.

## Files to Change
- `backend/src/bank/tests/support/bill-payment-writer.fake-database.ts`: new; the fake transaction manager and constants
- `backend/src/bank/tests/bill-payment.writer.spec.ts`: remove the fake database and the undo-locks describe; import from support
- `backend/src/bank/tests/bill-payment.writer.undo-locks.spec.ts`: new; the undo under reconciliation locks cases
