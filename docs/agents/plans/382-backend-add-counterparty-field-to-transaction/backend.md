# Backend Plan: Backend: add `counterparty` field to `Transaction`

Main plan: [plan.md](plan.md)

## Overview

One nullable `VARCHAR(255)` column on `bank_transactions`, validated with the existing
`trimToNull` pattern (blank → `null`, not `IsNotEmpty`), and threaded through create, edit,
serialization and the ledger query with exactly the same rules as `description`/`notes`: no new
lock, no new 409, no new index, no cache-class change (the three transaction routes already
carry `@CachePolicy(CacheClass.Never)`).

## Context

Current state, as explored (all paths under `backend/src/bank/` unless noted):

- `Transaction` (`entities/transaction.entity.ts`) already has `description` (`varchar(255)`,
  required) and `notes` (`text`, nullable, untrimmed) columns. The new `counterparty` column
  follows `description`'s type/length but `notes`'s nullability, with its own trimming behavior
  (see below).
- `field-validators.ts` already defines `DESCRIPTION_MAX_LENGTH = 255`, `NOTES_MAX_LENGTH = 2000`
  and the `trimToNull` transform, used today by `Account#bankName` / `branch` / `accountNumber`
  (`accounts/dto/create-account.dto.ts` and `update-account.dto.ts`) with the exact decorator
  stack to copy: `@Transform(trimToNull) @IsOptional() @IsString() @MaxCodePoints(...)`.
- `create-transaction.dto.ts` / `update-transaction.dto.ts` (`transactions/dto/`) currently
  declare only `date`, `amount`, `description`, `notes`.
- `transaction-response.ts` builds `TransactionResponse` / `LedgerRowResponse` through
  `serializeTransaction` / `serializeLedger`; both already carry `description`/`notes` verbatim.
- `ledger.query.ts` defines `LedgerRow` and `RawLedgerRow`, and the raw SQL
  (`ledgerPageSql`) explicitly lists the selected columns (`ledger.date, ledger.amount,
  ledger.description, ledger.notes, ...`) — the new column must be added to **both** the inner
  and outer `SELECT` lists and to the `LedgerRow` mapping in `page()`.
- `transaction-edit-rules.ts` defines `TransactionEdit` (re-exported by `transaction.writer.ts`)
  and `applyEdit`, which already copies `description`/`notes` through `definedFields(...)` —
  `amount`/`date` are the only fields with special-cased lock/untick logic, so
  `counterparty` needs no new branch there, just inclusion in the plain `Object.assign` field
  list.
- `transaction.service.ts`'s `create()` passes `notes: dto.notes ?? null` straight into
  `transactionRepository.create(...)` (the DTO already nulls blank input via `trimToNull`, but
  an omitted optional field is still `undefined`, not `null`); `counterparty` needs the same
  `dto.counterparty ?? null`. The module-level `editOf()` builds `TransactionEdit` from the same
  DTO fields (`amount`, `date`, `description`, `notes`) and needs `counterparty` added there too.
- `transfer-links/transfer-link.writer.ts` line 37's doc comment lists the fields a link/unlink
  never touches: `"amounts, dates, descriptions, notes and statement ticks"` — add `counterparty`
  to that list; no code change, since the field is simply never referenced by that writer.
- Existing test files already cover `description`/`notes` the same way the new field needs:
  `tests/bank/transactions/transaction-dtos.spec.ts`,
  `tests/bank/transactions/transaction-response.spec.ts`,
  `tests/bank/transactions/transaction.service/transaction.service.write.spec.ts`,
  `tests/bank/transactions/transaction.service/transaction.service.update.spec.ts`,
  `tests/bank/transactions/transactions.e2e-spec.ts`,
  `tests/bank/transactions/transactions.ledger.e2e-spec.ts`,
  `tests/database/integration/bank-schema.transactions.integration-spec.ts`.
- The migration pattern to copy is
  `src/database/migrations/20261108120021-bank-add-transactions-sent-to-accountant-at.ts` (and
  its spec, `tests/database/migrations/bank-add-transactions-sent-to-accountant-at-migration.spec.ts`):
  a single `queryRunner.addColumn`/`dropColumn` pair, asserted with `fakeQueryRunner()`. The
  newest migration today is `20261205120029-bank-link-bill-payment-transfers.ts`; use the next
  free timestamp, e.g. `20261224120030-bank-add-transactions-counterparty.ts` — verify no
  collision against the current `src/database/migrations/` listing before naming the file, since
  other issues may land first.
- Module docs already describe `description`/`notes` the same way the new field needs to be
  described: `docs/agents/modules/bank/transactions.md` (the "Transaction entity" table, the
  inline "Deferred: *Counterparty / payee*" sentence right after it, and the bottom `## Deferred`
  list's `- Counterparty / payee: [#87]` line) and
  `docs/agents/modules/bank/reconciliation/lifecycle-and-locks.md` (the "Lock matrix" table header
  `PATCH \`description\` / \`notes\`` and the pair-rule prose listing
  `` `date` / `description` / `notes` ``).
- Frontend already sends `counterparty` on create/edit (#383/#384); no frontend work here. No new
  endpoint, no auth/authorization change, no proxy change — only a new optional request field on
  two already-owner-scoped routes and one new always-present response key.

## Steps

- [01 — Migration and entity column](backend/01-migration-and-entity-column.md)
- [02 — DTO validation and the `COUNTERPARTY_MAX_LENGTH` constant](backend/02-dto-validation.md)
- [03 — Wire through response, ledger query, edit rules and the service](backend/03-wire-through-service.md)
- [04 — Update the module docs and the `TransferLinkWriter` comment](backend/04-update-docs.md)

## CI Checks

- `backend/`:
  - `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
  - `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
  - `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
  - `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
  - `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes

- Run everything through Docker (`docker-compose run --rm ward_tests ...` /
  `docker-compose run --rm ward_app yarn migration:run`), never on the host.
- Naming caution carried over from the issue: "counterparty" (this field) and "counterpart" (the
  other row of a linked transfer — `TransferCounterpartQuery`, `counterpart-transaction.resolver.ts`)
  are unrelated; do not cross-wire them while editing `transaction-edit-rules.ts` or
  `transfer-link.writer.ts`.
- `security` review is warranted (new request field accepted by `@StrictBody()` on two existing
  routes — no new endpoint, no auth/authorization change, no proxy change); `data-access` review
  is warranted (a new response key on every transaction/ledger response). Dispatch both once this
  plan's steps are implemented, before merging.
- `cache` review is not needed: `GET`/`POST`/`PATCH <base>/accounts/:accountId/transactions...`
  already carry `@CachePolicy(CacheClass.Never)`, unaffected by an added field.
- No index, no new column type beyond `VARCHAR(255)`, no backfill, no behavior change for
  existing rows (stay `NULL`).
