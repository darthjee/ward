# Error code, DTO and body parsing
Add the new error code, the request DTO, and the amount parsing for the transfer route.

- **Error code:** add `TRANSFER_SAME_ACCOUNT: 'TRANSFER_SAME_ACCOUNT'` to `ErrorCodes`. In `bank/body-reference-errors.ts`, add a `transferSameAccount()` factory that returns a `UnprocessableEntityException({ code, message: 'transfer to the same account' })`, in the same shape as `accountNotFoundInBody()` and `currencyMismatch()`.
- **`CreateTransferDto`:** it is used with `@StrictBody()`, so unknown keys answer 400.
  - `destination_account_id`: `@IsInt() @Min(1) @Max(MAX_INT_COLUMN)`, as in `pay-occurrence.dto.ts`.
  - `amount`: `@IsString()`.
  - `date`: `@IsLedgerDate()`. A date after UTC today + 1 answers 400.
  - `description`: optional, `@Transform(trimString)`, `@IsString()`, `@MaxCodePoints(DESCRIPTION_MAX_LENGTH)`. Do **not** use `@IsNotEmpty()`: a blank value after trimming is treated as absent.
  - `notes`: optional, `@Transform(trimString)`, `@IsString()`, `@MaxCodePoints(NOTES_MAX_LENGTH)`. A blank value is stored as `null`.
- **Amount parsing:** add a `transfer-body.ts` helper (mirror `payment-body.ts`) that turns the DTO plus the **source** account's currency into a normalized input `{ destinationId, amount: bigint, date, description: string | null, notes: string | null }`:
  - `parseAmountInput('amount', dto.amount, currency, {})` enforces the currency exponent and the 10^13 bound.
  - Then a manual `amount <= 0n` check answers 400 `amount must be greater than zero`.
  - A blank description becomes `null`, and so does a blank note.
- **Order:** this parsing runs only after the source 404 check, because it needs the source account's currency.

Unit specs:
- DTO: strict body, a positive magnitude is accepted, while zero, negative, too many decimals and an over-bound amount answer 400, and over-length description or notes answer 400.
- Body helper: trimming, and blank → `null`.

## Files to Change
- `backend/src/core/error-codes.ts` — add `TRANSFER_SAME_ACCOUNT`.
- `backend/src/bank/body-reference-errors.ts` — add the `transferSameAccount()` factory.
- `backend/src/bank/dto/create-transfer.dto.ts` — new DTO.
- `backend/src/bank/transfer-body.ts` — new parser: positive amount in the source currency, trimmed and nullable description and notes.
- `backend/src/bank/tests/create-transfer.dto.spec.ts`, `backend/src/bank/tests/transfer-body.spec.ts` — new specs.
