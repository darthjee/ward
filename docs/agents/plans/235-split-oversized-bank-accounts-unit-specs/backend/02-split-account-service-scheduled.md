# Split account.service.scheduled.spec.ts

`backend/src/bank/tests/account.service.scheduled.spec.ts` is 307 lines (35 tests) and holds
two top-level describes. Split it into two files mirroring the existing
`account.service.investment.spec.ts` (same import style; top describe with
create/update/responses children; `setupAccountService({ type: … })`), then delete it.

1. `backend/src/bank/tests/account.service.debt.spec.ts`: move
   `describe('AccountService with debt accounts')` (L10-172: `create`, `update`, `responses`
   with local `DEBT_RESPONSE`) verbatim. Imports: `BadRequestException`, `buildAccount`,
   `PERSONAL`, `ErrorCodes`, `defaultDebtState` (`../account-types/debt-details.js`),
   `codeOf`, `createDto`, `setupAccountService`, `STORED_DEBT`, `updateDto`,
   `type CreateAccountDto` (only those actually used). ~171 lines.
2. `backend/src/bank/tests/account.service.provider-expense.spec.ts`: move
   `describe('AccountService with provider-expense accounts')` (L174-307: `create`, `update`,
   `schedule validator gate`, `responses`) verbatim. Keep the whole
   `schedule validator gate` block here, including its test using `type: 'debt'`, so titles
   don't change. Imports: `BadRequestException`, `buildAccount`, `PERSONAL`,
   `defaultProviderExpenseState` (`../account-types/provider-expense-details.js`),
   `AccountService` (type, used in the provider `it.each`), `createDto`,
   `setupAccountService`, `updateDto`, `type CreateAccountDto`. ~142 lines.
3. Delete `backend/src/bank/tests/account.service.scheduled.spec.ts` (`git rm`).

Expected: 35 tests total across the two new files.

## Files to Change
- `backend/src/bank/tests/account.service.debt.spec.ts` — new; debt-account describe
- `backend/src/bank/tests/account.service.provider-expense.spec.ts` — new; provider-expense describe
- `backend/src/bank/tests/account.service.scheduled.spec.ts` — deleted
