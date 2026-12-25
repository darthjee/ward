# Backend Plan: Backend: Category entity, CRUD, archive and guarded delete

Issue: [386-backend-category-entity-crud.md](../../issues/386-backend-category-entity-crud.md)

Main plan: [plan.md](plan.md)

## Overview
The feature mirrors the Account feature under `backend/src/bank/accounts/`: owner scoping,
name-clash mapping, delete guard, DTOs, serializer and controller decorators.

## Context
`Transaction` cannot be classified yet. This is the first sub-issue of #89. `categoryId` is not
accepted or returned by any transaction endpoint here (#387), and there is no frontend work
(#388, #389). `bank_categories` is the second table that stores the owner directly. There is no
user or organization deletion/purge hook in `backend/src`, so nothing needs cascading.

## Steps

- [01 — Migration and entities](backend/01-migration-and-entities.md)
- [02 — Service, DTOs, controller and wiring](backend/02-service-controller-wiring.md)
- [03 — Test support and specs](backend/03-tests.md)
- [04 — Documentation](backend/04-documentation.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

Also check the migration both ways: `docker-compose run --rm ward_app yarn migration:run`, then
`migration:revert`.

## Notes
- The delete guard cannot be reached through the API yet. Tests set `categoryId` directly on
  stored rows (raw SQL in the integration specs).
- The FK does not enforce that a category and a transaction's account share an owner. #387 must
  check that.
- New endpoints and user input: run the `security` and `data-access` reviews after implementation.
- No proxy or Navi change. `@OwnerScopedController` already handles cache invalidation of the
  owner's `bank` subtree.
