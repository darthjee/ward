# Add `categoryId` to Transaction

Add the nullable `category_id` FK column to `bank_transactions` and thread it through the whole
transaction create/update/response path, following the recent `counterparty` addition
(issue #382/#385, PR #385) as the template: entity column + DTO fields in both create/update +
`TransactionEdit` field + `editOf()`/`applyEdit()` wiring + presenter/ledger-query fields.

- Migration (`backend/src/database/migrations/<timestamp>-bank-add-transactions-category.ts`):
  `queryRunner.addColumn('bank_transactions', new TableColumn({ name: 'category_id', type: 'int',
  isNullable: true }))`, then `queryRunner.createForeignKey('bank_transactions',
  new TableForeignKey({ columnNames: ['category_id'], referencedTableName: 'bank_categories',
  referencedColumnNames: ['id'], onDelete: 'RESTRICT' }))` — grep `createForeignKey` across
  `backend/src/database/migrations/` first to match the exact FK-add idiom already used for
  `transfer_id` / `reconciliation_id`-style nullable FK columns on `bank_transactions`, and
  follow it precisely rather than improvising a new shape. `down()` drops the FK then the column.
- `Transaction` entity (`backend/src/bank/entities/transaction.entity.ts`): add
  `@Column({ name: 'category_id', type: 'int', nullable: true }) categoryId!: number | null;` —
  same bare-`@Column` pattern as `transferId` / `reconciliationId` (the real FK lives only in the
  migration, not in the entity decorators).
- DTOs:
  - `backend/src/bank/transactions/dto/create-transaction.dto.ts` — add `category_id?: number`
    (optional int, nullable not needed on create — omit to leave uncategorised).
  - `backend/src/bank/transactions/dto/update-transaction.dto.ts` — add
    `category_id?: number | null` (nullable so a `PATCH` can clear it), same
    `@IsOptionalNonNull()` pattern used for other optional/nullable ints.
- Edit plumbing: `backend/src/bank/transactions/transaction-edit-rules.ts` (`TransactionEdit`
  interface + `applyEdit()`'s `definedFields({...})` call) and
  `backend/src/bank/transactions/transaction.service.ts` (`editOf()`, `plainEdit()`,
  `linkedEdit()`, `create()`'s `transactionRepository.create({...})`) — add `categoryId`
  alongside `counterparty` in every one of these. Confirm (do not re-derive) that
  `assertEditAllowed()` (cleared-row lock) and `assertMayEdit()` (payment-generated 403) are left
  untouched — neither depends on which fields are sent, so `category_id` needs no new lock-matrix
  entry, matching the issue's "no new lock" requirement.
- **Foreign-id resolution — explicit, intentional divergence**: an unknown, foreign or
  wrong-context `category_id` in a transaction body resolves to a uniform **404**, checked
  before any 409 — not the 422 `accountNotFoundInBody()` / `transactionNotFoundInBody()`
  convention used by every other foreign id in a bank body (`paying_account_id`,
  `provider_account_id`, `counterpart_transaction_id`). Resolve the category the same way an
  owner-scoped row is resolved by a route param (see `ownerNotFound()` /
  `backend/src/core/validation/parse-id.js`'s pattern), not through
  `backend/src/bank/body-reference-errors.ts`'s existing helpers. An **archived** category is
  still a valid value to assign (archived only drops out of the frontend's new-assignment
  picker) — do not reject an archived category id.
- Presenter / ledger query: `backend/src/bank/transactions/transaction-response.ts`
  (`TransactionResponse` / `LedgerRowResponse` interfaces, `serializeTransaction()` /
  `serializeLedger()`) and `backend/src/bank/transactions/ledger.query.ts` (`LedgerRow` /
  `RawLedgerRow` interfaces and the hand-written SQL `SELECT`) — add `category_id` to every one
  of these.

## Files to Change

- `backend/src/database/migrations/<timestamp>-bank-add-transactions-category.ts` — new
  migration (nullable `category_id` column + FK `ON DELETE RESTRICT`).
- `backend/src/bank/entities/transaction.entity.ts` — add `categoryId` column.
- `backend/src/bank/transactions/dto/create-transaction.dto.ts`,
  `update-transaction.dto.ts` — add `category_id`.
- `backend/src/bank/transactions/transaction-edit-rules.ts` — add `categoryId` to
  `TransactionEdit` / `applyEdit()`.
- `backend/src/bank/transactions/transaction.service.ts` — thread `categoryId` through
  `editOf()`, `plainEdit()`, `linkedEdit()`, `create()`; resolve foreign/unknown `category_id` to
  a uniform 404.
- `backend/src/bank/transactions/transaction-response.ts` — add `category_id` to both response
  shapes and both serializers.
- `backend/src/bank/transactions/ledger.query.ts` — add `category_id` to the raw SQL `SELECT`
  and both row interfaces.
