# Schema integration spec
Extend `backend/src/database/tests/integration/bank-schema.integration-spec.ts` and fix the
undo sequences broken by a new last migration. Registering the migration in `test-data-source.ts`
(step 01) already makes `migrations-registry` and `migrations-round-trip` cover it.

- **Fix hard-coded undo counts**: every `undoLastMigration()` sequence that assumes `…027` is the
  last migration needs one extra leading undo (for transfers): the `// reconciliations` blocks
  around lines 673–676, 764–765 and 780–781, and the `describe('down')` chain around lines
  888–937 (add a first step asserting `bank_transfers` is gone and `transfer_id` dropped, update
  the title listing the undo order). Re-check by running the suite rather than trusting line
  numbers.
- **New `describe('bank_transfers')`** (add a `TRANSFERS` constant and a local
  `insertTransfer(ds)` helper):
  - `bank_transfers` columns are exactly `id`, `created_at`, `updated_at`.
  - `columnInfo(ds, TRANSACTIONS, 'transfer_id')` matches `{ type: 'int', nullable: true }`;
    `indexColumns(ds, TRANSACTIONS, 'idx_bank_transactions_transfer_id')` equals `['transfer_id']`.
  - Delete rule is `RESTRICT`: query `information_schema.REFERENTIAL_CONSTRAINTS` for
    `CONSTRAINT_NAME = 'fk_bank_transactions_transfer_id'` in `DATABASE()` (new pattern; a local
    query is fine, or a small helper in `schema-inspection.ts`).
  - Deleting a transfer still referenced by a transaction rejects with
    `/foreign key constraint fails/` (existing style, line ~199); deleting the transaction first,
    then the transfer, succeeds.
  - Setting `transfer_id` to a non-existent id (`UPDATE … SET transfer_id = 999999`) rejects with
    `/foreign key constraint fails/`.
- Existing `ledger.integration-spec.ts` / `reconciliation.integration-spec.ts` stay unchanged as
  the regression check.

## Files to Change
- `backend/src/database/tests/integration/bank-schema.integration-spec.ts` — undo-count fixes and
  new `bank_transfers` block.
- `backend/src/database/tests/integration/schema-inspection.ts` — optional `deleteRule` helper.
