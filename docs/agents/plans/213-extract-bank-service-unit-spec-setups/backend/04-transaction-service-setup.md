# Add transaction service setup
Create `backend/src/bank/tests/support/transaction-service-setup.ts`:
- Move `setup()` into it, renamed `setupTransactionService(options: TransactionServiceSetupOptions = {})`. The options are `{ account?: Account | null; stored?: Transaction | null; statements?: ... }`, and they replace the positional `(account, stored, options)` signature.
  - Defaults: `buildAccount()` and `buildTransaction()`. Apply them only when the key is `undefined`, so that `account: null` and `stored: null` are kept.
  - Keep every mock created inside the call: `manager.transaction` and the collaborators that tests `jest.spyOn`, namely `paymentGenerated.isPaymentGenerated` and `counterpartQuery.counterparts`.
- Build `writer` and `pairWriter` with `buildTransactionWriters` from step 01.
- Also export `buildTransaction`, `buildStatement`, `row` and `conflictCode`. Each one is used by at least two of the split files.
- Keep `createDto` local: only the `create` block uses it.

Add JSDoc, and use `.js` extensions on relative imports.

## Files to Change
- `backend/src/bank/tests/support/transaction-service-setup.ts` — new setup and shared helpers
