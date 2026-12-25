# Migration and entities

Create one migration, `20261225120031-bank-create-categories.ts` (class
`BankCreateCategories20261225120031`; keep the global sequence number above the latest existing
migration).

`up`:
- Create `bank_categories` as `20261108120016-bank-create-accounts.ts` does: helper id/timestamp
  columns, nullable `user_id` and `organization_id`, `name` (255, required), `kind`
  (`income`/`expense`, required), nullable `archived_at`.
- In raw SQL: virtual `active_name_key VARCHAR(255) COLLATE utf8mb4_0900_as_cs AS
  (IF(archived_at IS NULL, LOWER(name), NULL))`, unique indexes on `(user_id, active_name_key)`
  and `(organization_id, active_name_key)`, and CHECK `bank_categories_exactly_one_owner`.
- Add `bank_transactions.category_id` (nullable int), its index, and the FK to
  `bank_categories.id` with `ON DELETE RESTRICT`. See
  `20261123120027-bank-create-reconciliations.ts` for the precedent.

`down`: remove the FK, index and column first, then `DROP TABLE IF EXISTS bank_categories` in raw
SQL (`dropTable` breaks on generated columns).

Add the `Category` entity with properties named exactly `userId` / `organizationId`
(`ownerWhere()` relies on them); do not map `active_name_key`. Map
`Transaction.categoryId` (`category_id`, nullable int). Transaction serializers pick fields
explicitly, so it does not leak, and `@StrictBody()` keeps rejecting it.

## Files to Change
- `backend/src/database/migrations/20261225120031-bank-create-categories.ts` — new migration.
- `backend/src/bank/entities/category.entity.ts` — new entity and kind enum/type.
- `backend/src/bank/entities/transaction.entity.ts` — add `categoryId`.
- `backend/src/bank/entities/account.entity.ts` — update any "only table storing the owner" comment.
