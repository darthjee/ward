# Migration and entity column

Add the nullable `counterparty VARCHAR(255)` column to `bank_transactions`, mirroring the
`sent_to_accountant_at` migration exactly (same `addColumn`/`dropColumn` shape, same spec
style with `fakeQueryRunner()`), and declare the new `Transaction#counterparty` field.

Start with the migration spec (it only needs `fakeQueryRunner()`, no DB), then the migration,
then the entity field, then the schema-integration assertion that actually runs against MySQL.

## Files to Change

- `backend/src/database/migrations/20261224120030-bank-add-transactions-counterparty.ts` (new) —
  `up()`: `queryRunner.addColumn('bank_transactions', new TableColumn({ name: 'counterparty',
  type: 'varchar', length: '255', isNullable: true }))`; `down()`: `queryRunner.dropColumn(...)`.
  Pick the actual next-free timestamp at implementation time (verify against the current
  `src/database/migrations/` listing).
- `backend/tests/database/migrations/bank-add-transactions-counterparty-migration.spec.ts` (new)
  — copy `bank-add-transactions-sent-to-accountant-at-migration.spec.ts`'s three `it`s
  (`up` only adds the column, `up` adds it as the right nullable type with no default, `down`
  drops it), adjusted for `counterparty` / `varchar` / length `255`.
- `backend/src/bank/entities/transaction.entity.ts` — add
  `@Column({ type: 'varchar', length: 255, nullable: true }) counterparty!: string | null;`
  next to `description`/`notes`, with a one-line doc comment ("Free-text payee; `null` when
  unset.").
- `backend/tests/database/integration/bank-schema.transactions.integration-spec.ts` — add an
  `it` asserting `columnInfo(ds, TRANSACTIONS, 'counterparty')` matches
  `{ type: 'varchar', nullable: true }` (mirroring the existing `sent_to_accountant_at` and
  `transfer_id` assertions in the same file), and, if practical, a row-insert assertion that a
  new transaction leaves `counterparty` `NULL` by default (mirroring the existing
  `sent_to_accountant_at` one).
