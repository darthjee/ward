# Update, split and move the specs

1. **Rewrite source paths** in `import`s and `jest.mock` calls. Nearly every Bank e2e spec has `jest.mock('.../src/bank/account-balances.query.js', ...)`, which becomes `.../src/bank/accounts/account-balances.query.js`. `yarn typecheck` does not check `jest.mock` strings, so search for them. The `jest.requireActual('.../support/in-memory-ledger.query.js')` half does not change.
2. **Split `bank-small-helpers.spec.ts`**: move the whole `describe('account conflicts', ...)` block, unchanged, to a new `tests/bank/accounts/account-conflicts.spec.ts`. Its imports there are `ConflictException`, `QueryFailedError`, the five helpers from `../../../src/bank/accounts/account-conflicts.js`, and `ErrorCodes` from `../../../src/core/http/error-codes.js`. Remove those now unused imports from the original; the `bigintTransformer` and `trimToNull` cases stay.
3. **Move `account-dtos.nested.spec.ts`** to `tests/bank/account-types/` with `git mv`. The folder depth is the same, so `../support/account-dtos.pipes.js` still resolves; only the DTO paths change.
4. **Comment in `support/account-dtos.pipes.ts`**: it names both specs without folders. Name them as `accounts/account-dtos.spec.ts` and `account-types/account-dtos.nested.spec.ts`. The file itself stays in `support/`.

## Files to Change

- `backend/tests/bank/accounts/account-conflicts.spec.ts` — new, cases taken from `bank-small-helpers.spec.ts`
- `backend/tests/bank/bank-small-helpers.spec.ts` — remove the account conflicts cases and their imports
- `backend/tests/bank/accounts/account-dtos.nested.spec.ts` — move to `backend/tests/bank/account-types/`, rewrite imports
- `backend/tests/bank/support/account-dtos.pipes.ts` — imports and comment
- `backend/tests/bank/support/account-service-setup.ts`, `backend/tests/bank/support/debt-account-handler.fixtures.ts` — imports
- `backend/tests/bank/bank-module.loader.spec.ts`, `backend/tests/bank/transfers/transfer.writer.spec.ts` — imports
- `backend/tests/bank/accounts/*.spec.ts` — imports of the moved units and DTOs
- `backend/tests/bank/account-types/`: `debt-account.handler.spec.ts`, `investment-account.handler.spec.ts`, `investment-details.spec.ts`, `provider-expense-account.handler.spec.ts`, `provider-expense-details.spec.ts`, `schedule-fields.spec.ts` — nested DTO imports
- `backend/tests/bank/**/*.e2e-spec.ts` — `jest.mock` path of `account-balances.query`
- `backend/tests/database/integration/`: `reconciliation.balances.integration-spec.ts`, `ledger.integration-spec.ts`, `provider-bills.integration-spec.ts`, `bill-payments.races.integration-spec.ts`, `bill-payments.writes.integration-spec.ts`, `support/bill-payments-setup.ts` — imports
