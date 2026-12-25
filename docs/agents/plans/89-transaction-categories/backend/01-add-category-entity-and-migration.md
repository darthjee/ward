# Add the Category entity and its migration

Create the `Category` entity (`bank_categories`) and the migration that creates it, following
`Account`'s owner pattern exactly — `bank_categories` is a **second** table that stores the
owner directly, since categories aren't scoped to one account and so can't inherit ownership
through a parent record the way every other bank child table does.

- Columns: `id`, `user_id` / `organization_id` (nullable ints, exactly one set), `name`
  (required, trimmed, ≤255), `kind` (`'income'` / `'expense'`, required), `archived_at`
  (nullable datetime), `created_at` / `updated_at`.
- Reuse the exact `account.entity.ts` shape for the owner columns and `archivedAt`; the
  generated `active_name_key` column is **not** mapped on the entity (same reasoning as
  `Account`: TypeORM must never read/write it).
- Migration: `createTable` with the plain columns, then one raw-SQL `ALTER TABLE` (mirroring
  `20261108120016-bank-create-accounts.ts`'s `ACCOUNTS_CONSTRAINTS_SQL` export) that in one
  statement adds:
  - `active_name_key VARCHAR(255) COLLATE utf8mb4_0900_as_cs AS (IF(archived_at IS NULL, LOWER(name), NULL)) VIRTUAL`;
  - two unique indexes, `idx_bank_categories_user_id_active_name_key (user_id, active_name_key)`
    and `idx_bank_categories_organization_id_active_name_key (organization_id, active_name_key)`
    (these double as the owner-lookup indexes, same as accounts');
  - `CONSTRAINT bank_categories_exactly_one_owner CHECK ((user_id IS NULL) <> (organization_id IS NULL))`.
- `down()` uses raw `DROP TABLE IF EXISTS bank_categories` (not `dropTable`), same reason as the
  accounts migration (no `typeorm_metadata` table to read the generated column's expression
  from).
- `kind` is validated at the DTO/entity level only (`@IsIn(['income', 'expense'])`), no DB-level
  `ENUM`/`CHECK` — matching how `Account.type` is already handled (no existing precedent for a
  DB-enforced enum column in this codebase).
- Add a `category-fields.ts` (or equivalent) owner-helper mirroring `account-fields.ts`'s
  `ownerColumns` / `accountOwnerWhere`, built on the same `ownerWhere` / `OwnerScope` from
  `backend/src/core/owner/owner-context.js`, typed to `Category` instead of `Account`.

## Files to Change

- `backend/src/bank/entities/category.entity.ts` — new `Category` entity (owner columns, `name`,
  `kind`, `archivedAt`, timestamps), same folder as `account.entity.ts` / `transaction.entity.ts`.
- `backend/src/database/migrations/<timestamp>-bank-create-categories.ts` — new migration:
  `createTable('bank_categories', ...)` + the raw-SQL constraint/index ALTER + raw-SQL `down()`.
- `backend/src/bank/categories/category-fields.ts` (new) — `ownerColumns` / `categoryOwnerWhere`
  helpers for `Category`, mirroring `backend/src/bank/account-fields.ts`.
