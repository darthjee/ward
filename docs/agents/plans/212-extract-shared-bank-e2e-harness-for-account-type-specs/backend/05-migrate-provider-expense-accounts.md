# Migrate provider-expense-accounts spec
In `backend/src/bank/tests/provider-expense-accounts.e2e-spec.ts`:

- `describeUniform404({ type: 'provider_expense', label: 'provider', routes: PROVIDER_ROUTES, getApp: () => app, getRepos: () => repos, create: createProvider, assertUnchanged })`
  where `assertUnchanged(id)` keeps
  `expect(detailsOf(id)).toMatchObject({ forAccountant: true, providerTaxId: null })` and the
  no-transactions check.
- `describeCaching({ type: 'provider_expense', getApp: () => app, create: createProvider, patchBody: { provider_expense: { for_accountant: false } } })`.
- Do NOT add a request-logging block (this spec has none today).
- Remove now-unused imports; keep `jest.mock` declarations as they are.
- Run the file's tests and compare titles with the Step 01 baseline.

## Files to Change
- `backend/src/bank/tests/provider-expense-accounts.e2e-spec.ts` — use the harness for `uniform 404` and `caching`.
