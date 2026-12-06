# Split provider-expense-accounts

**Current file.** `provider-expense-accounts.e2e-spec.ts` is 548 lines with 168 tests.

**Fixtures.** Move the constants into a new `support/provider-expense-accounts.fixtures.ts` (~50 lines): `DEFAULT_PROVIDER_EXPENSE`, `FULL_PROVIDER_EXPENSE`, `*_RESPONSE`, `SCHEDULE_FIELDS` (7 entries, used by both the schedule and validation files) and `PROVIDER_ROUTES` (7 routes).

**Shared helpers.** Build the helpers with `accountTypeSpec({ type: 'provider_expense', seed: 'Accountant', ... })`.

**Split into four files:**

| File | Contents | Est. lines | Tests |
|---|---|---|---|
| `provider-expense-accounts.e2e-spec.ts` | create, responses, PATCH (`itRejectsATypeChange`, `itLocksTheCurrencyAfterTransactions`), ledger, archived (`describeArchivedAccount`), `describeDelete`, `describeNameUniquenessAcrossTypes` (`unarchive: false`), `describeList` (with `untouched` = bills findCalls, `queryTypes ['regular','debt','investment']`), `describeUniform404` (66), `describeCaching` (2) | ~210–250 | 106 |
| `provider-expense-accounts.validation.e2e-spec.ts` | validation block: `itRejectsNestedBodies` (14 cases) plus the 5 local `it`s, including the 32-character `toEqual` test | ~115 | 38 |
| `provider-expense-accounts.schedule.e2e-spec.ts` | "schedule lives on the provider bills" block | ~95 | 10 |
| `provider-expense-accounts.bills-summary.e2e-spec.ts` | `bills_summary` block. Keeps the `ProviderBillsSummaryQuery` import and the `provider-bills-summary.query` mock. | ~120 | 14 |

That adds up to 168.

**Every new file repeats:**

- the imports
- the 4 `jest.mock` lines
- `let app` / `let repos`
- `beforeAll(buildBankTestApp, 30_000)` and `afterAll`
- the `describe.each(CONTEXTS)` wrapper

**Keep the order.** Inside the main file, list must run after create and responses, because the N+1 test needs `rows.length > 2`. The bills-summary tests must stay in their original order, because the grouped-query test relies on the providers the earlier tests created.

## Files to Change

- `backend/src/bank/tests/provider-expense-accounts.e2e-spec.ts`: trimmed down to the main scenarios, using the shared helpers.
- `backend/src/bank/tests/provider-expense-accounts.validation.e2e-spec.ts` (new)
- `backend/src/bank/tests/provider-expense-accounts.schedule.e2e-spec.ts` (new)
- `backend/src/bank/tests/provider-expense-accounts.bills-summary.e2e-spec.ts` (new)
- `backend/src/bank/tests/support/provider-expense-accounts.fixtures.ts` (new): the constants, `SCHEDULE_FIELDS` and `PROVIDER_ROUTES`.
