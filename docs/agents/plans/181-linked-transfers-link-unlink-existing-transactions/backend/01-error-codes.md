# Error codes and conflict factories

Add the new codes and their factories, and make the error filter carry `reason` / `side` for
`TRANSACTION_NOT_LINKABLE`.

- Add `TRANSACTION_NOT_FOUND`, `TRANSFER_AMOUNT_MISMATCH`, `TRANSACTION_NOT_LINKABLE`,
  `TRANSACTION_NOT_LINKED` to `ErrorCodes` (`TRANSFER_SAME_ACCOUNT` comes from #183).
- 422 factories next to `accountNotFoundInBody` / `currencyMismatch`: `transactionNotFoundInBody()`
  (uniform; static message that never reveals another owner's row), `transferAmountMismatch()`.
- 409 factories (in #183's transfer conflicts file if it exists, else a new `transfer-conflicts.ts`):
  `transactionNotLinkable(reason, side)`, `transactionNotLinked()`.
- `core/http-exception.filter.ts`: when the exception response object carries string `reason` and/or
  `side`, copy them into the `error` payload (whitelist those two keys only; extend `ErrorPayload`
  type). Existing payloads stay byte-identical.
- Unit specs for each factory and for the filter pass-through (present / absent).

## Files to Change
- `backend/src/core/error-codes.ts` — new codes
- `backend/src/bank/body-reference-errors.ts` — 422 factories
- `backend/src/bank/transfer-conflicts.ts` (new or #183's) — 409 factories
- `backend/src/core/http-exception.filter.ts` — `reason` / `side` pass-through
- `backend/src/core/tests/http-exception.filter.spec.ts`, `backend/src/bank/tests/*conflicts*.spec.ts` — specs
