# Backend Plan: Linked transfers: backend migration and Transfer entity

Main plan: [plan.md](plan.md)

## Overview
Add the `bank_transfers` table and the nullable `bank_transactions.transfer_id` FK
(`ON DELETE RESTRICT`), map them with a `Transfer` entity and `Transaction.transferId` (plain
column, no TypeORM relations), register the entity everywhere bank entities are registered, and
add unit / e2e / integration specs. Nothing reads or writes `Transfer` yet (#183 adds the writer).

## Context
- Precedent: `backend/src/database/migrations/20261123120027-bank-create-reconciliations.ts`
  (currently the last migration) — `createTable(…, true)` with `idColumn()` / `createdAtColumn()` /
  `updatedAtColumn()` from `./helpers.js`, an exported raw-SQL `ALTER` constant, and a defensive
  `down` using a private `#exists(queryRunner, view, column, name)` on `information_schema`.
- The FK is raw SQL because TypeORM's `getTable` hits the missing `typeorm_metadata` table.
- Exploration found two corrections to the issue spec, applied below:
  1. `reconciliation_id` rejection in POST/PATCH bodies **is already covered** in
     `backend/src/bank/tests/transaction-locks.e2e-spec.ts` (`describe('mass assignment')`);
     the work there is adding `transfer_id` rows, not new `reconciliation_id` coverage.
  2. `bank-schema.integration-spec.ts` has hard-coded `undoLastMigration()` sequences that assume
     `…027` is last; each needs one extra undo once `…028` lands.
- No entity-metadata spec pattern exists in the repo; the entity mapping is covered by the
  integration specs (via `test-data-source.ts`'s `ENTITIES`) instead of introducing a new pattern.

## Steps

- [01 — Migration and its unit spec](backend/01-migration.md)
- [02 — Transfer entity, Transaction.transferId and registration](backend/02-entity-and-registration.md)
- [03 — Body and response regression specs](backend/03-body-and-response-specs.md)
- [04 — Schema integration spec](backend/04-schema-integration-spec.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Never run yarn on the host; always through `docker-compose run --rm ward_tests …`.
- Migration timestamp `20261201120028` is indicative; only ordering after `…027` matters. If
  another branch lands a `…028` first, renumber (the `migrations-registry` integration spec will
  catch it).
- No `skipInProduction` — purely additive.
- Out of scope: `transfer` response field, transfer route/service (#183), pair-aware
  PATCH/DELETE (#184), docs (#187).
- No new endpoint, no cache class, no Navi change; no security-relevant surface beyond the
  pinned "never accepted / never returned" behaviour.
