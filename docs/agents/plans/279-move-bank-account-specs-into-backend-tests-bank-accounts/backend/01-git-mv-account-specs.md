# Move the files with git mv
First confirm that #259 has landed: `backend/tests/bank/` exists and `backend/src/bank/tests/`
does not. Record the `yarn test` suite and test counts on the current `main`
(`docker-compose run --rm ward_tests yarn test`).

Then create `backend/tests/bank/accounts/` and `git mv` each of the 20 files listed below from
`backend/tests/bank/` into it. Use no content changes, and commit this as a pure-rename commit so
review shows the renames.

```bash
cd backend/tests/bank
mkdir -p accounts
for f in account-balances.query.spec.ts account-dtos.nested.spec.ts account-dtos.spec.ts \
  account-reconciliation-guard.spec.ts account-reconciliation-locks.e2e-spec.ts \
  account-refs.spec.ts account-response.spec.ts account.presenter.spec.ts \
  account.service.debt.spec.ts account.service.investment.spec.ts \
  account.service.provider-expense.spec.ts account.service.regular.spec.ts \
  account.service.regular.update.spec.ts accounts.caching.e2e-spec.ts \
  accounts.controller.spec.ts accounts.create.e2e-spec.ts accounts.list.e2e-spec.ts \
  accounts.owner-context.e2e-spec.ts accounts.update.e2e-spec.ts \
  paying-account.resolver.spec.ts; do git mv "$f" accounts/; done
```

Do **not** move `account-type.registry.spec.ts`, which belongs to `account-types/`. Do not move
`account.test-support.ts`, `bank-controllers.test-support.ts`, `support/` or any `accountant*` spec.
If a listed file is missing, or a new account-concern spec appeared after #259, apply #277's
placement rule. If the placement is ambiguous, leave the file at the root and note it in the PR.

## Files to Change
- `backend/tests/bank/<20 account specs>` → `backend/tests/bank/accounts/<same names>`: renamed only.
