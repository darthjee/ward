# Backend Plan: Transaction categories

Main plan: [plan.md](plan.md)

## Shared contracts

See [plan.md → Shared contracts](plan.md#shared-contracts) for the full `Category` route table,
field rules, the `category_id` 404-on-foreign-id exception, and the refund-detection contract.
Backend produces every piece of that contract; frontend only consumes it.

## Steps

- [01 — Add the Category entity and its migration](backend/01-add-category-entity-and-migration.md)
- [02 — Add Category CRUD endpoints](backend/02-add-category-crud-endpoints.md)
- [03 — Add `categoryId` to Transaction](backend/03-add-transaction-category-field.md)
- [04 — Add refund detection to the accountant hand-off](backend/04-add-refund-detection.md)
- [05 — Add backend tests](backend/05-add-backend-tests.md)
- [06 — Update backend docs](backend/06-update-backend-docs.md)

## CI Checks

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- Only if a MySQL-backed integration spec is added for the new migration (step 01's check
  constraint / generated column): `docker-compose run --rm ward_tests yarn test:integration`
  (CI job: `backend_integration`)

## Notes

- Next migration timestamps continue the `<YYYYMMDDHHMMSS>-bank-<action>.ts` sequence after the
  latest bank migration, `20261224120030-bank-add-transactions-counterparty.ts` — use timestamps
  dated on or after today.
- Open design decisions resolved by this plan (not left for implementation time to improvise):
  `category_id` on a transaction body answers a uniform 404 on any unknown/foreign id (not the
  422 `accountNotFoundInBody()` convention used by other foreign ids); `kind` is validated at the
  DTO/entity level only (`@IsIn(['income', 'expense'])`, no DB-level `ENUM`/`CHECK`), matching
  how `Account.type` is already handled; refund rows become mark-sent/unsent eligible alongside
  charges (see step 04).
