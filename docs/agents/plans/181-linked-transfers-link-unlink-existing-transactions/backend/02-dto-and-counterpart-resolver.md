# Link DTO and counterpart resolver

**DTO** — `LinkTransferDto` with `counterpart_transaction_id`: `@IsInt() @Min(1) @Max(MAX_INT_COLUMN)`
(from `dto/field-validators.ts`), consumed through `@StrictBody()` so unknown keys → 400.

**Counterpart resolver** — `CounterpartTransactionResolver.resolve(manager, owner, pathAccount, counterpartId)`,
modelled on `paying-account.resolver.ts` and sharing helpers with #183's destination resolver
(owner filter via `accountOwnerWhere`, type, archived, currency):

1. Load the counterpart transaction with its account inside the DB transaction; the account is read
   with `lock: { mode: 'pessimistic_read' }` and filtered by owner, `archivedAt: IsNull()` and
   type ≠ `provider_expense`. Any miss → 422 `TRANSACTION_NOT_FOUND` (uniform).
2. Counterpart account id equals path account id → 422 `TRANSFER_SAME_ACCOUNT`.
3. Currencies differ → 422 `CURRENCY_MISMATCH`.

Unit specs cover each branch, including "other owner's transaction" and "archived counterpart
account" returning the identical 422 body.

## Files to Change
- `backend/src/bank/dto/link-transfer.dto.ts` — new DTO
- `backend/src/bank/counterpart-transaction.resolver.ts` — new resolver (extract shared helpers from #183's destination resolver where natural)
- `backend/src/bank/tests/link-transfer-dtos.spec.ts` — DTO spec
- `backend/src/bank/tests/counterpart-transaction.resolver.spec.ts` — resolver spec
