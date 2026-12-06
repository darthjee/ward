# Split debt-accounts

**Current file.** `debt-accounts.e2e-spec.ts` is 438 lines with 166 tests.

**Fixtures.** Move the constants into a new `support/debt-accounts.fixtures.ts` (~40 lines): `DEFAULT_DEBT`, `FULL_DEBT`, `FULL_DEBT_RESPONSE` and `DEBT_ROUTES` (6 routes).

**Shared helpers.** Build the helpers with `accountTypeSpec({ type: 'debt', seed: 'Loan', ... })`. Debt currently posts its transactions inline. Replace that with `spec.addTransaction`, using the 10.00 'Payment' body.

**Split into two files:**

| File | Contents | Est. lines | Tests |
|---|---|---|---|
| `debt-accounts.e2e-spec.ts` | create, responses, PATCH (merge / paired-rule / rescale / JPY tests stay local, plus `itRejectsATypeChange` and `itLocksTheCurrencyAfterTransactions` with `{debt:{instalment_amount:'500.00'}}`), ledger, `describeArchivedAccount`, `describeDelete`, `describeNameUniquenessAcrossTypes` (others regular), `describeList` (`queryTypes []`), `describeUniform404` (57), `describeCaching` (2) | ~230 | 105 |
| `debt-accounts.validation.e2e-spec.ts` | validation: `itRejectsNestedBodies` (19), 2 local `it`s, `itAcceptsNestedBodies` (9), plus `describeRequestLogging` (1) | ~120 | 61 |

That adds up to 166.

**Before moving on.** At the end of this step, check that every option and branch of `account-type-scenarios.ts` and `account-type-validation.ts` is used by at least one of the three account-type specs.

## Files to Change

- `backend/src/bank/tests/debt-accounts.e2e-spec.ts`: trimmed down, using the shared helpers.
- `backend/src/bank/tests/debt-accounts.validation.e2e-spec.ts` (new)
- `backend/src/bank/tests/support/debt-accounts.fixtures.ts` (new)
