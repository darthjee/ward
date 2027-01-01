# Backend Plan: Investment valuation history: backend classification, migration and history API

Main plan: [plan.md](plan.md)

## Overview
Five steps, each shipping its own specs: schema and backfill, classification on writes,
classification in responses, pure history arithmetic, then the history route with its
authorization and cache behaviour. Steps are ordered: 01 before 02 and 03, and 04 before 05.

## Context
Spec: [investment valuation history](docs/agents/specs/investment-valuation-history/specs.md)
Spec revision: `sha256:c133f9c874a34fa27c1ddfdd604212c8bc81d9445d2139b28f987b92276ca131`
The spec wins on technical detail; the issue on scope.

The work is in `backend/src/bank/`, `backend/src/database/migrations/` and `backend/tests/`.
The `(account_id, date, id)` index already exists. `TransferWriter#writePair` is shared by the
transfer route and the scheduled-transfer sweep. Owner-scoped controllers already declare
`user-scoped` and owner-prefix invalidation.

## Steps
- [01 - Classification column and legacy migration](backend/01-classification-migration.md)
- [02 - Classification on write paths](backend/02-classification-writes.md)
- [03 - Classification in responses](backend/03-classification-responses.md)
- [04 - History arithmetic](backend/04-history-arithmetic.md)
- [05 - History route, authorization and cache](backend/05-history-route.md)

## CI Checks
- `backend/`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

Also verify the migration on the dev database:
`docker-compose run --rm ward_app yarn migration:run`, then
`docker-compose run --rm ward_app yarn migration:revert`, then run it again. While
`make dev-up` is running, use `docker-compose exec ward_app` instead.

## Notes
- Reviews asked by the issue: **data-access** (migration, history SQL) and **security**
  (ownership, roles, cache, logging).
- No infra, proxy or cache (Navi) change: the route falls under the existing bank paths and Navi
  does not warm it.
- Old code running between the migration and the deploy may write `NULL` on investment rows.
  This is expected: they read as `other`.
- `transaction.service.ts` is close to the 300-line limit (280 by `wc`); step 02 moves its edit
  helpers out before adding code.
- A cached response to a request without `to` can outlive midnight. The spec accepts this; add no
  mechanism for it.
