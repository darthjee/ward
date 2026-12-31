# Registration and e2e coverage

Source wiring:

- `bank.module.ts`: add `CreditCardAccountHandler` to `providers` and to the `ACCOUNT_TYPE_HANDLERS` `inject` list; add `CreditCardDetails` to `forFeature`.
- `bank-routes.module.ts`: add `CreditCardDetails` to `forFeature`.
- `create-account.dto.ts` / `update-account.dto.ts`: add `credit_card?: CreditCardDetailsDto` with the same decorator stack as `debt`. The registry's foreign-object check then covers it automatically.
- Update the type list in the `account-type-handler.ts` doc comment.

Test support:

- `in-memory-bank-repos.ts`: add `creditCardDetails`, include it in the account-delete cascade and in the `paying_account_id` set-null loop.
- `build-bank-test-app.ts`: map `CreditCardDetails` in the `bare` repositories.
- `account-type-spec.ts`: add `'credit_card'` to `AccountType`.
- New `credit-card-accounts.fixtures.ts`, copying `investment-accounts.fixtures.ts`.

E2e specs, Personal and organization, reusing `account-type-scenarios.ts`, `account-type-validation.ts` and `account-type-e2e.ts`:

- Lifecycle: create (with and without `credit_card`), list by `?type=credit_card` with one details query, detail, PATCH merge, archive, unarchive, delete with cascade, delete refused with transactions, name uniqueness across types, uniform 404, caching, request logging.
- Ledger: negative charge, positive payment and refund, positive balance allowed.
- Validation: unknown keys, `null` nested object, single day, ranges, foreign nested objects in both directions, non-zero opening balance on create and PATCH, paying account (unknown, other owner, not regular, archived, other currency), currency change, archived PATCH (409, and 400 first when malformed), organization roles.
- Manual transfer to a card is rejected (pins the current scope).

Also extend `account-dtos.nested.spec.ts` for the new nested object. Existing suites must stay green without behavior changes.

## Files to Change

- `backend/src/bank/bank.module.ts`
- `backend/src/bank/bank-routes.module.ts`
- `backend/src/bank/accounts/dto/create-account.dto.ts`
- `backend/src/bank/accounts/dto/update-account.dto.ts`
- `backend/src/bank/account-types/account-type-handler.ts`
- `backend/tests/support/bank/in-memory/in-memory-bank-repos.ts`
- `backend/tests/support/bank/build-bank-test-app.ts`
- `backend/tests/support/bank/account-types/account-type-spec.ts`
- `backend/tests/support/bank/account-types/credit-card-accounts.fixtures.ts` (new)
- `backend/tests/bank/account-types/credit-card-accounts.e2e-spec.ts` (new)
- `backend/tests/bank/account-types/credit-card-accounts.validation.e2e-spec.ts` (new)
- `backend/tests/bank/account-types/account-dtos.nested.spec.ts`
