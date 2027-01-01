# Classification in responses

Every real row of an investment account carries a non-null `classification` (`NULL` reads as
`other`). The key is absent on other account types and on the virtual opening row.

- Spread the step 01 helper in `serializeTransaction` and `serializeLedger`. This covers create,
  edit (including linked rows, through `savedTransactionResponse`), transfer create and link
  (each side by its own account).
- `LedgerQuery`: select `classification` and carry it on `LedgerRow`; mirror it in the in-memory
  fake.
- Leave `transfer.counterpart`, the opening row, accountant charges and bill responses unchanged.

Tests: key present on each response kind (including a legacy `NULL` row), absent for regular,
debt, provider-expense and credit-card accounts and on the opening row; existing contract specs
pass without edits to their expected non-investment bodies.

Relies on:
- [api.md: Classification on transactions](../../../specs/investment-valuation-history/api.md#classification-on-transactions)
- [api.md: Compatibility](../../../specs/investment-valuation-history/api.md#compatibility)
- [testing.md: API and authorization](../../../specs/investment-valuation-history/testing.md#api-and-authorization)

## Files to Change
- `backend/src/bank/transactions/transaction-response.ts` — response types and both serializers.
- `backend/src/bank/transactions/ledger.query.ts` — select and map the column.
- `backend/tests/support/bank/in-memory/in-memory-ledger.query.ts` — map the column.
- `backend/tests/bank/transactions/transaction-response.spec.ts` — presence/absence cases.
- `backend/tests/bank/transactions/ledger.query/` and the ledger integration spec — column returned.
