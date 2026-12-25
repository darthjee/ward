# Service, DTOs, controller and wiring

Add `backend/src/bank/categories/`, mirroring `bank/accounts/`.

Service:
- Scope by `ownerWhere(owner)` (cast for `Category`; `accountOwnerWhere` is typed to `Account`)
  and `ownerColumns(owner)`; a missing or foreign id gives `ownerNotFound()`.
- `list`: active only unless `archived=true`, which includes archived ones too (same meaning as
  accounts); sort by `name`, then `id`.
- Create, rename and unarchive map `MYSQL_DUPLICATE_ENTRY` to 409 `CATEGORY_NAME_TAKEN` (own
  conflicts file; `mapNameClash` is account-specific).
- Editing an archived category is allowed.
- Update must not re-insert a concurrently deleted row: lock the row in a transaction (as
  `lockAccount` does) or use `update()`, not a bare find-then-`save()`.
- Archive and unarchive save only when the state changes (idempotent).
- Delete: find the owned row, pre-check `Transaction` `existsBy({ categoryId })`, then delete in a
  try/catch mapping `MYSQL_ROW_IS_REFERENCED` to the same 409 `CATEGORY_HAS_TRANSACTIONS`, with a
  message pointing to archive.

DTOs and serializer: `name` uses `trimString` and `MaxCodePoints` (255), required on create;
`kind` is `income`/`expense`. On `PATCH` both are optional and reject `null`
(`IsOptionalNonNull`). `archived` is `@IsIn(['true','false'])`. The response is
`{ id, name, kind, archived_at, created_at, updated_at }`, without owner fields.

Controller: `@OwnerScopedController('bank')`; `GET categories.json` for every member; `POST
categories.json` (201), `PATCH categories/:id.json`, `POST categories/:id/archive.json` and
`unarchive.json` (200), `DELETE categories/:id.json` (204). Every write has
`@MinOrgRole(OrgRole.ADMIN)` and `@CachePolicy(CacheClass.Never)`; bodies use `@StrictBody()`;
ids go through `parseId` before `await this.loader.services()`. No `GET categories/:id.json`.

Wiring: `Category` in `forFeature` of both modules; controller in `BankRoutesModule`; service
provided, exported and re-exported by the lazy `BankModule` and returned by
`BankModuleLoader#services()`.

## Files to Change
- `backend/src/bank/categories/` — new service, conflicts, controller, DTOs, serializer.
- `backend/src/bank/bank-routes.module.ts` — entity and controller (and its comment).
- `backend/src/bank/bank.module.ts` — entity, provider, export.
- `backend/src/bank/bank-module.loader.ts` — `BankServices` and `services()`.
- `backend/src/core/http/error-codes.ts` — `CATEGORY_NAME_TAKEN`, `CATEGORY_HAS_TRANSACTIONS`.
