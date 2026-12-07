# Split account-dtos.spec.ts

`backend/src/bank/tests/account-dtos.spec.ts` is 308 lines (136 tests), all top-level
describes, no `beforeEach`: `CreateAccountDto` (L22-72), `UpdateAccountDto` (L74-90),
`nested debt object` (L92-164), `nested investment object` (L166-233),
`nested provider_expense object` (L235-294), `ListAccountsQueryDto` (L296-308, own plain
`ValidationPipe` and local `parse`). Shared header helpers (L10-20): `pipe`
(`StrictValidationPipe`), `DAY_MS`, `isoDay`, `create(body)`, `update(body)`.

1. Create `backend/src/bank/tests/support/account-dtos.pipes.ts` exporting `isoDay`,
   `create(body)` and `update(body)` moved verbatim; `pipe` and `DAY_MS` stay module-internal.
   It imports `StrictValidationPipe` (`../../../core/validation/strict-validation.pipe.js`),
   `CreateAccountDto`, `UpdateAccountDto` (adjust relative paths). Short header comment/JSDoc.
   ~35 lines.
2. Create `backend/src/bank/tests/account-dtos.nested.spec.ts` with the three
   `nested … object` describes moved verbatim (with their local `FULL_DEBT`,
   `FULL_INVESTMENT`, `FULL_PROVIDER_EXPENSE`). Imports: `BadRequestException`,
   `DebtDetailsDto`, `INVESTMENT_KINDS`, `InvestmentDetailsDto`, `ProviderExpenseDetailsDto`
   (only those used) and the helpers from the new support file. ~211 lines.
3. In the original file, keep `CreateAccountDto`, `UpdateAccountDto` and
   `ListAccountsQueryDto`; replace the local helpers with imports from the support file
   (`ListAccountsQueryDto` keeps its own `ValidationPipe`/`parse`); drop now-unused imports.
   ~90 lines.

Do not touch `transaction-dtos.spec.ts`, which has its own identical `isoDay` (out of scope).

Expected: 136 tests total across the two spec files.

## Files to Change
- `backend/src/bank/tests/support/account-dtos.pipes.ts` — new; `isoDay`, `create`, `update` helpers
- `backend/src/bank/tests/account-dtos.nested.spec.ts` — new; nested debt/investment/provider_expense blocks
- `backend/src/bank/tests/account-dtos.spec.ts` — keep top-level DTO blocks, import helpers, prune imports
