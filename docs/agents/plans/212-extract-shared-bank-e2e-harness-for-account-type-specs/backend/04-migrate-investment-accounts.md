# Migrate investment-accounts spec
In `backend/src/bank/tests/investment-accounts.e2e-spec.ts`:

- `describeUniform404({ type: 'investment', label: 'investment', routes: INVESTMENT_ROUTES, getApp: () => app, getRepos: () => repos, create: createInvestment, assertUnchanged })`
  where `assertUnchanged(id)` keeps the existing `detailsOf(id)?.liquidityDays` null check and the
  `repos.transactions.rows.some(r => r.accountId === id)` false check.
- `describeCaching({ type: 'investment', getApp: () => app, create: createInvestment, patchBody: { investment: { liquidity_days: 3 } } })`.
- `describeRequestLogging({ title: 'investment accounts request / response logging (e2e)', exercise, secrets: ['Secret broker', 'secret-note-marker', '7.6543', '2031-07-19', '77777', '4321.98'] })`
  with `exercise` holding the existing create / PATCH 200 / GET 200 / PATCH 400 / PATCH 400 sequence verbatim.
- Remove now-unused imports; keep `jest.mock` declarations as they are.
- Run the file's tests and compare titles with the Step 01 baseline.

## Files to Change
- `backend/src/bank/tests/investment-accounts.e2e-spec.ts` — use the harness for the three shared blocks.
