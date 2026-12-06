# Split investment-accounts

**Current file.** `investment-accounts.e2e-spec.ts` is 465 lines with 183 tests.

**Fixtures.** Move the constants into a new `support/investment-accounts.fixtures.ts` (~45 lines): `NULL_INVESTMENT`, `FULL_INVESTMENT`, `KINDS` (7 entries) and `INVESTMENT_ROUTES` (7 routes).

**Shared helpers.** Build the helpers with `accountTypeSpec({ type: 'investment', seed: 'CDB', ... })`.

**Split into two files:**

| File | Contents | Est. lines | Tests |
|---|---|---|---|
| `investment-accounts.e2e-spec.ts` | create, opening balance, responses, PATCH (with `itRejectsATypeChange`), ledger, `describeArchivedAccount`, `describeDelete`, `describeNameUniquenessAcrossTypes` (others regular and debt), `describeList` (`queryTypes ['debt']`), `describeUniform404` (66), `describeCaching` (2) | ~250 | 116 |
| `investment-accounts.validation.e2e-spec.ts` | validation: `itRejectsNestedBodies` (15), the 4 local `it`s and `itAcceptsNestedBodies` (14). Also takes the top-level `describeRequestLogging` call (1). | ~140 | 67 |

That adds up to 183. Each file repeats the imports, the 4 mocks, the setup and teardown, and the `describe.each(CONTEXTS)` wrapper.

## Files to Change

- `backend/src/bank/tests/investment-accounts.e2e-spec.ts`: trimmed down, using the shared helpers.
- `backend/src/bank/tests/investment-accounts.validation.e2e-spec.ts` (new)
- `backend/src/bank/tests/support/investment-accounts.fixtures.ts` (new)
