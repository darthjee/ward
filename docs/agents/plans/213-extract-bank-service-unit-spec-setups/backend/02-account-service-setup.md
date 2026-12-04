# Add setupAccountService factory
Create `backend/src/bank/tests/support/account-service-setup.ts` with one `setupAccountService(options: AccountServiceSetupOptions = {})`. It replaces `setup()`, `setupDebt()`, `setupInvestment()` and `setupProviderExpense()` from `account.service.spec.ts`. Import `buildAccount`, `NO_BILLS_SUMMARY` and `NO_RECONCILIATION` from `../account.test-support.js`.

Options are all optional:
- `type`: `'regular' | 'debt' | 'investment' | 'provider_expense'`, default `'regular'`.
- `account`: `Account | null`. The default is `buildAccount({ type })`, with `openingBalance: 0n` for investment. Detect an omitted value with `'account' in options` or `=== undefined`, so that an explicit `null` is kept. With `null`, `accountRepository.findOneBy` and the locked `findOne` both resolve `null`, which reproduces `setup(null)`.
- `details`: the default is the type's stored fixture.
- `schedule`: the default is `NO_SCHEDULE_CHECK`.

The `type` option selects the profile independently of `account`. Existing calls such as `setupDebt(buildAccount())` pass a regular account to the debt profile.

Internal per-type profile table, keeping every current default exactly:
- **Handlers:** cumulative.
  - regular: `[Regular]`
  - debt: `+Debt`
  - investment: `+Investment`
  - provider_expense: `+ProviderExpenseAccountHandler(NO_BILLS_SUMMARY)`
  - Do not register all four for regular, or `rejects a type without a handler` breaks.
- **Regular profile:**
  - `accountRepository` has `find → []`, `currentBalances → openingBalance + 1n`, and a `delete` mock.
  - The separate `lockedManager.getRepository` returns `{ save: transactionalSave (id 99), findOne }`.
  - `manager` has only `transaction`.
  - `reconciliation` uses fresh `jest.fn`s (`hasAny`, `latestFinished`, `openStatement`).
- **Typed profiles:**
  - `manager` is `{ getRepository: jest.fn(repositoryFor), transaction → work(manager) }`, and `lockedManager` is the same object as `manager`.
  - The Account repo is `{ save: accountSave (returns id ?? 99), findOne }`. Any other entity gets `{ save: detailsSave, find: detailsFind }`.
  - `find → [account]`, `currentBalances → new Map()`, and reconciliation uses `NO_RECONCILIATION`.
  - Details entity: `DebtDetails`, `InvestmentDetails` or `ProviderExpenseDetails`.
- **Provider_expense:**
  - The manager's Account repo has `findOne(opts) → opts?.lock ? account : null` and `findOneBy → null`. `accountRepository.findOneBy` still returns the account.
  - `ProviderBill → billsRepo` (`find → []`, `save` echoes the row).
- **Locked reads:** every locked `findOne`, regular or typed, pushes its options into `accountLocks: unknown[]`.

Return the union of keys: `service`, `registry`, `accountRepository`, `balances`, `manager`, `lockedManager`, `reconciliation`, `accountLocks`, `accountSave`, `transactionalSave` (alias of `accountSave`), `detailsSave`, `detailsFind`, `investmentHandler` and `billsRepo`.

Every `jest.fn` and every mutable object must be created inside the call. Nothing is module-level except immutable constants.

Also export from this module:
- the constants `NO_SCHEDULE_CHECK`, `STORED_DEBT`, `STORED_INVESTMENT` and `STORED_PROVIDER_EXPENSE`
- the account helpers `createDto`, `updateDto` and `codeOf`, which all three split files use

Add JSDoc, and use `.js` extensions on relative imports.

## Files to Change
- `backend/src/bank/tests/support/account-service-setup.ts` — new factory, profile table, fixtures and shared helpers
