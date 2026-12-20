# Move the two root test-support files

Rename the two `*.test-support.ts` files at the root of `backend/tests/bank/` with `git mv`, dropping the suffix because the folder already says it:
- `backend/tests/bank/account.test-support.ts` becomes `backend/tests/support/bank/account.ts`
- `backend/tests/bank/bank-controllers.test-support.ts` becomes `backend/tests/support/bank/bank-controllers.ts`

No file may remain at the old paths.

## Files to Change
- `backend/tests/bank/account.test-support.ts` — renamed to `backend/tests/support/bank/account.ts`
- `backend/tests/bank/bank-controllers.test-support.ts` — renamed to `backend/tests/support/bank/bank-controllers.ts`
