# Add the `BILL_PAYMENT_TRANSACTION` error

Add the new 409 code and a factory for it. Model the factory on `transactionCleared()` and
`accountArchived()`.

- Code: `BILL_PAYMENT_TRANSACTION`.
- Message: `"Undo the payment from the bill instead"`.
- Status: 409 Conflict, in the same envelope as the other 409s.

Unit-test the factory: status, code and message.

## Files to Change

- `backend/src/core/error-codes.ts`: add `BILL_PAYMENT_TRANSACTION` to `ErrorCodes`.
- `backend/src/bank/bill-conflicts.ts`: add `billPaymentTransaction()`. It is bill-specific, so it
  sits next to the other bill conflicts.
- `backend/src/bank/tests/bill-conflicts.spec.ts`: create or extend it to cover the factory,
  depending on what exists.
