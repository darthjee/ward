# Issue: Backend: add `counterparty` field to `Transaction`

## Description

Adds a `counterparty` field to the `Transaction` entity: who paid, or who was paid, on a
transaction. Part of #87 (Counterparty / payee on transactions); the design (field shape,
validation, edge cases) was agreed there.

## Problem

Ward's ledger has `description` and `notes`, but no dedicated field for **who** the money moved
with. See #87 for the full rationale and the alternatives considered (a structured payee entity
was rejected there).

## Expected Behavior

- Every transaction, on any account type, can optionally carry a `counterparty`: free text, the
  name of the person or organization paid, or who paid.
- Accepted on create and edit (`POST`/`PATCH /accounts/:accountId/transactions.json...`) and
  returned by every transaction response and ledger row (response key always present, `null`
  when unset).
- Behaves like `description`/`notes` for every rule that already separates narrative fields from
  balance-affecting ones.

## Solution

### Scope

**In scope:**

- Migration: nullable `counterparty VARCHAR(255)` column on `bank_transactions`.
- Entity + DTO: trimmed, blank → `null`, over 255 characters → 400 (same bound as
  `description`). Validation follows the existing `trimToNull` pattern (`@Transform(trimToNull)
  @IsOptional() @IsString() @MaxCodePoints(...)`), already used for `Account#bankName` /
  `branch` / `accountNumber` — not `description`'s `trimString` + `IsNotEmpty` (which rejects
  blank instead of nulling it) and not plain `notes` (which isn't trimmed at all). A new
  `COUNTERPARTY_MAX_LENGTH` constant is added alongside `DESCRIPTION_MAX_LENGTH` /
  `NOTES_MAX_LENGTH` in `field-validators.ts`, even though its value (255) matches
  `description`'s today, so the two bounds can move independently later.
- Wire it through `TransactionService`'s create/edit/serialization and the ledger query, with
  the same rules as `description`/`notes`:
  - editable on a cleared (reconciled) row — not locked like `amount`/`date`;
  - 409 `ACCOUNT_ARCHIVED` on an archived account, same as any other field;
  - no interaction with transfer-pair mirroring (optional and independent of the `transfer`
    relationship).
  Concretely touches `TransactionResponse` / `LedgerRowResponse` / `serializeTransaction` /
  `serializeLedger` (`transaction-response.ts`), `LedgerRow` and both `SELECT` lists
  (`ledger.query.ts`), `TransactionEdit` / `applyEdit` (`transaction-edit-rules.ts`), and
  `create()` / `editOf()` (`transaction.service.ts`).
- Update the `Transaction entity` table in
  [transactions.md](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#transaction-entity)
  and drop the inline "Deferred: Counterparty / payee" sentence right after it; reword (not
  delete) the bottom `## Deferred` list entry for #87 to name only what's still actually deferred
  under that epic (payee catalogue / search / analytics — see *Out of scope* below), since the
  plain free-text field is no longer deferred once this ships. Also add `counterparty` alongside
  `description` / `notes` in the
  [lock matrix](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/reconciliation/lifecycle-and-locks.md#lock-matrix)
  table header and prose — it follows the exact same row.
- Update `TransferLinkWriter`'s doc comment (`transfer-link.writer.ts`), which currently lists
  "amounts, dates, descriptions, notes and statement ticks" as staying untouched by the other
  leg's edit — add `counterparty` to that list.

**Out of scope:**

- Any UI change — already shipped in #383/#384 ("Frontend: show and edit counterparty in the
  transaction form and ledger"), merged *ahead of* this backend piece. That frontend already
  whitelists and sends `counterparty` on create/edit whenever the user fills it in, so right now
  — until this issue ships — any attempt to use that already-deployed field fails:
  `@StrictBody()`'s `forbidNonWhitelisted` answers 400 for the still-unrecognized key. See
  *Backward compatibility* below.
- `POST <base>/accounts/:accountId/transfers.json` does **not** gain a `counterparty` field: both
  legs of a transfer are the user's own accounts, so there is no third-party payee to name at
  creation time. It stays settable afterward with a PATCH on either leg, same as any other
  optional field added after a transfer is created.
- Bill / provider-expense payment generation does not auto-populate `counterparty` from the
  vendor/bill name — a generated transaction is still free to have it filled in by hand
  afterward (editability still follows the existing `payment_generated` role rule).
- The accountant charges response (`AccountantChargesQuery`) does not gain a `counterparty` key
  either — it already omits `notes` today, so it stays narrow by the same logic.
- A payee catalogue entity, search/filtering, or analytics by counterparty — all explicitly out
  of scope for the whole epic (#87).

### Edge cases

- Blank, or whitespace-only, input → `null`, not a validation error (the `trimToNull` transform,
  not `IsNotEmpty`).
- Over 255 characters → 400, never truncated.
- Transfer rows, provider-expense charges — field is simply optional, no special-casing.
- Cleared transactions — `counterparty` stays editable; only `amount`/`date` are locked.
- Archived accounts — read-only along with every other field.
- Naming caution for whoever implements this: "counterparty" (this field, a free-text payee) and
  "counterpart" (the *other* row of a linked transfer — `TransferCounterpartQuery`,
  `counterpart-transaction.resolver.ts`) are unrelated concepts that happen to share almost the
  same word; don't let the similarity cross-wire them.

### Testing strategy

Validation (trim, blank/whitespace → `null`, length bound) in `transaction-dtos.spec.ts`;
serialization (`counterparty: null` present by default) in `transaction-response.spec.ts` and the
ledger rows it covers; editability on a cleared row and 409 on an archived account in
`transaction.service/transaction.service.{write,update}.spec.ts`; no effect on transfer-pair
mirroring; end-to-end coverage in `transactions.e2e-spec.ts` / `transactions.ledger.e2e-spec.ts`;
a migration spec (mirroring `bank-add-transactions-sent-to-accountant-at.spec.ts`) and a
nullable-column assertion in `bank-schema.transactions.integration-spec.ts`.

### Performance & security considerations

No new index, no new attack surface beyond the existing whitelist `ValidationPipe`. No
request/response body is logged anywhere in the backend (there's no body-logging middleware at
all — not a bank-specific rule); `counterparty` is exactly as unlogged as every other field,
`description`/`notes` included.

### Data sensitivity & ownership

Same sensitivity tier as `description`: freeform personal/financial text, reachable only through
the already owner-scoped transaction routes. No new access check — it inherits
`AccountService#findOwned` like every other transaction field.

### Caching

No change: all three transaction routes (`GET`/`POST`/`PATCH .../transactions...`) already carry
`@CachePolicy(CacheClass.Never)`; adding a field to an already-never-cached response changes
nothing for Navi.

### Memory footprint

Negligible — one nullable `VARCHAR(255)` column, no new in-memory structures or always-on code.

### Backward compatibility

Additive and backward-compatible on its own: a nullable column (existing rows stay `NULL`, no
backfill) and an additive response key (`counterparty: null` by default) break no existing
client. The one real wrinkle is rollout order, already flagged above: the frontend half
(#383/#384) is live *before* this backend half, so the already-shipped Counterparty UI is
presently non-functional (`StrictBody` 400s on the unknown key) until this issue ships — reason
enough to prioritize it.

### Owning module

`bank` (already owns `Transaction`); one new column, no new module, no tier change.

## Benefits

Gives the ledger a dedicated place to record who money moved with, with no new entity or route.
