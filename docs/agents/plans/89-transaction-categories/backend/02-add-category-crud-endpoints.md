# Add Category CRUD endpoints

Build `CategoriesController`, `CategoryService` and its DTOs following `accounts/`'s exact
shape (the account-structure tier — every write needs `admin`), and wire the new entity/service
into both the resident and lazy halves of the `BankModule`.

- `CategoriesController` (`backend/src/bank/categories/categories.controller.ts`):
  `@OwnerScopedController('bank')`; `list()` (GET, every member, default `@CachePolicy` from the
  class decorator) accepting an optional `?archived=true` query (mirrors
  `list-accounts-query.dto.ts`); `create()` / `update()` / `archive()` / `unarchive()` /
  `delete()` all `@MinOrgRole(OrgRole.ADMIN)` + `@CachePolicy(CacheClass.Never)`; bodies via
  `@StrictBody()` only; ids via `parseId()`.
- `CategoryService` (`backend/src/bank/categories/category.service.ts`): constructor-DI only
  (repository + collaborators), `list/find/findOwned/create/update/archive/unarchive/delete`,
  public-before-private per the lint rule.
  - `delete()`: check `Transaction` rows referencing the category first (mirroring
    `AccountService#delete()`'s `balances.hasTransactions()` check), then catch the MySQL
    FK-restrict error as a race guard — both map to `categoryHasTransactions()` (409
    `CATEGORY_HAS_TRANSACTIONS`).
  - `archive()` / `unarchive()`: idempotent, same shape as `AccountService`; `unarchive()`
    re-runs the same `mapNameClash()`-style helper against the active-name unique index (409
    `CATEGORY_NAME_TAKEN` on a clash).
  - `update()`: changing `kind` while archived → 409 `CATEGORY_ARCHIVED` (rename stays allowed
    while archived, same as accounts).
- DTOs (`backend/src/bank/categories/dto/`): `CreateCategoryDto` (`name` required —
  `@Transform(trimString)` + `@IsString()` + `@IsNotEmpty()` + `@MaxCodePoints(255)`; `kind`
  required `@IsIn(['income', 'expense'])`), `UpdateCategoryDto` (both optional, same
  validators), `ListCategoriesQueryDto` (`archived?: boolean`).
- `category-conflicts.ts` (`backend/src/bank/categories/category-conflicts.ts`): exports
  `categoryNameTaken()`, `categoryHasTransactions()`, `categoryArchived()` (all
  `ConflictException` factories keyed to new `ErrorCodes` entries), plus a `mapNameClash()`-style
  helper for the categories' unique indexes.
- `ErrorCodes` (`backend/src/core/http/error-codes.ts`): add a `CATEGORY_` group next to the
  `ACCOUNT_` group — `CATEGORY_NAME_TAKEN`, `CATEGORY_HAS_TRANSACTIONS`, `CATEGORY_ARCHIVED`.
- Lazy module wiring:
  - `backend/src/bank/bank-routes.module.ts` (resident): add `Category` to the
    `TypeOrmModule.forFeature([...])` array and `CategoriesController` to `controllers`.
  - `backend/src/bank/bank.module.ts` (lazy): add `Category` to its own
    `TypeOrmModule.forFeature([...])` array, add `CategoryService` to `providers`/`exports`, and
    re-export it (`export { CategoryService } from './categories/category.service.js';`).
  - `backend/src/bank/bank-module.loader.ts`: add `categories: CategoryService;` to the
    `BankServices` interface and `categories: moduleRef.get(bank.CategoryService),` in
    `services()`.

## Files to Change

- `backend/src/bank/categories/categories.controller.ts` — new controller (list/create/update/
  archive/unarchive/delete).
- `backend/src/bank/categories/category.service.ts` — new service.
- `backend/src/bank/categories/category-conflicts.ts` — new conflict-exception helpers.
- `backend/src/bank/categories/category-fields.ts` — from step 01 (owner helpers), used here.
- `backend/src/bank/categories/dto/create-category.dto.ts`,
  `update-category.dto.ts`, `list-categories-query.dto.ts` — new DTOs.
- `backend/src/core/http/error-codes.ts` — add the `CATEGORY_*` codes.
- `backend/src/bank/bank-routes.module.ts` — register `Category` entity + `CategoriesController`
  (resident).
- `backend/src/bank/bank.module.ts` — register `Category` entity + `CategoryService` (lazy),
  re-export `CategoryService`.
- `backend/src/bank/bank-module.loader.ts` — add `categories` to `BankServices` and `services()`.
