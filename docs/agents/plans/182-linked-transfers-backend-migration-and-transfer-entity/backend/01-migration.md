# Migration and its unit spec
Create `backend/src/database/migrations/20261201120028-bank-create-transfers.ts`, class
`BankCreateTransfers20261201120028`, mirroring the reconciliations migration (class JSDoc, module
constants `TRANSFERS = 'bank_transfers'`, `TRANSACTIONS = 'bank_transactions'`).

- `up`:
  1. `queryRunner.createTable(new Table({ name: 'bank_transfers', columns: [idColumn(), createdAtColumn(), updatedAtColumn()] }), true)` — no owner columns.
  2. `queryRunner.query(TRANSACTIONS_TRANSFER_SQL)`, with the exported, JSDoc'd constant:

     ```sql
     ALTER TABLE `bank_transactions`
       ADD COLUMN `transfer_id` INT NULL,
       ADD INDEX `idx_bank_transactions_transfer_id` (`transfer_id`),
       ADD CONSTRAINT `fk_bank_transactions_transfer_id` FOREIGN KEY (`transfer_id`)
         REFERENCES `bank_transfers` (`id`) ON DELETE RESTRICT
     ```
- `down` (defensive, same `#exists` helper on `information_schema`): drop FK
  `fk_bank_transactions_transfer_id` if in `TABLE_CONSTRAINTS`; drop index
  `idx_bank_transactions_transfer_id` if in `STATISTICS`; drop column `transfer_id` if
  `hasColumn`; then ``DROP TABLE IF EXISTS `bank_transfers` ``.
- Register it in `test-data-source.ts`'s `MIGRATIONS` array (import + entry after the `…027`
  entry).
- Unit spec `backend/src/database/tests/bank-create-transfers-migration.spec.ts`, copying the
  style of `bank-create-reconciliations-migration.spec.ts` (`fakeQueryRunner` / `asQueryRunner`,
  local `sqls()` helper):
  - `up` calls are `['createTable', 'query']`, `createTable` second arg is `true`; table name
    `bank_transfers`, columns exactly `id`, `created_at`, `updated_at`; no indices/FKs on it.
  - `TRANSACTIONS_TRANSFER_SQL` contains `transfer_id` `INT NULL`, the index name, the FK name,
    `REFERENCES \`bank_transfers\`` and `ON DELETE RESTRICT`.
  - `down` "drops all" (information_schema queries return rows, `hasColumn` true) asserts the
    exact statement list in order; "skips when nothing exists" leaves only `DROP TABLE IF EXISTS`.

## Files to Change
- `backend/src/database/migrations/20261201120028-bank-create-transfers.ts` — new migration.
- `backend/src/database/tests/bank-create-transfers-migration.spec.ts` — new unit spec.
- `backend/src/database/tests/integration/test-data-source.ts` — import and add to `MIGRATIONS`.
