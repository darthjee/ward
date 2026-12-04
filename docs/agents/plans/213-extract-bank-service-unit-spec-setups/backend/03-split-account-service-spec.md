# Split account.service.spec.ts
Replace `backend/src/bank/tests/account.service.spec.ts` with three files that import from `./support/account-service-setup.js`. Only the call sites change:
- `setup(x)` becomes `setupAccountService({ account: x })`. This includes `setup(null)` at L151, 242, 309, 417 and 495.
- `setupDebt(a, d, s)` becomes `setupAccountService({ type: 'debt', account: a, details: d, schedule: s })`.
- `setupInvestment(...)` and `setupProviderExpense(...)` convert the same way. For `(undefined, undefined, schedule)` calls, pass only `{ type, schedule }`.

| New file | Describe blocks | its |
|---|---|---|
| `account.service.regular.spec.ts` | `AccountService` (L79-500), plus local `mysqlError` | 48 |
| `account.service.scheduled.spec.ts` | `AccountService with debt accounts` and `... with provider-expense accounts`, with `DEBT_RESPONSE` kept local inside the debt `responses` block | 29 |
| `account.service.investment.spec.ts` | `AccountService with investment accounts` | 15 |

The total is 92. Delete the original file. Do not edit or relax any assertion. Run the three new specs.

## Files to Change
- `backend/src/bank/tests/account.service.spec.ts` — delete
- `backend/src/bank/tests/account.service.regular.spec.ts` — new
- `backend/src/bank/tests/account.service.scheduled.spec.ts` — new
- `backend/src/bank/tests/account.service.investment.spec.ts` — new
