# Backend Plan: Split oversized database integration specs

Main plan: [plan.md](plan.md)

## Overview

Replace three oversized integration specs with the split decided in the issue, without changing
what is tested. Every new spec and support file must be at most 300 lines. Test count to preserve:
**93** `it`/`it.each` calls (54 in `bank-schema.tables` — jest reports 7 extra cases from the
`it.each` over `PROVIDER_SCHEDULE_COLUMNS` — 25 in `reconciliation`, 14 in `bill-payments`).

## Context

- `backend/eslint.config.mjs` turns `max-lines` off for spec files; a later #232 sub-issue turns it
  back on as a warning at 300 lines. Support files (`support/*.ts`) already fall under the
  `**/*.ts` block (`max-lines: warn 300`, plus the jsdoc param/returns rules) — follow the JSDoc
  style of `support/bank-seed.ts`.
- Precedent: `bank-schema.provider-bills.integration-spec.ts` and
  `bank-schema.schedule-fields.integration-spec.ts` each have their own top-level
  `describe('bank schema (MySQL)')`, the same title as `bank-schema.tables`. Keep the existing
  top-level describe titles in every new file so the full `describe`/`it` titles match one to one.
- The lifecycle block is identical in all three files for `beforeEach` (`resetDatabase(ds)` +
  `ds.runMigrations()`) and `afterAll` (`ds.destroy()`); `beforeAll` in `reconciliation` and
  `bill-payments` additionally wires repositories/queries/writer.
- Nothing imports from the three files being deleted. The only text reference is a comment in
  `backend/src/bank/tests/support/in-memory-reconciliation.query.ts:14` naming
  `reconciliation.integration-spec.ts`.
- Estimated sizes (backend exploration): `bank-seed.ts` ~165 after the move (so no
  `bank-schema-seed.ts` needed), largest new spec `reconciliation.query` ~225. All targets fit.

## Steps

- [01 — Add the migrated data source lifecycle helper](backend/01-migrated-data-source.md)
- [02 — Split bank-schema.tables](backend/02-split-bank-schema-tables.md)
- [03 — Split reconciliation](backend/03-split-reconciliation.md)
- [04 — Split bill-payments](backend/04-split-bill-payments.md)
- [05 — Verify counts, lint and coverage](backend/05-verify.md)

## CI Checks

- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)

## Notes

- Run `yarn test:integration` **before** touching anything and record the per-file and total test
  counts and the run time; put before/after numbers in the PR.
- Hook order matters: `useMigratedDataSource()` must be called first inside the describe, and any
  extra wiring `beforeAll` registered after it (jest runs `beforeAll` hooks in registration order).
- The `down` test is coupled to the exact migration order in `test-data-source.ts` (it undoes 14
  migrations from the newest, including a non-bank auth migration). Move it verbatim; it needs only
  the full `runMigrations()` from the lifecycle helper.
- Moving the 19 other integration specs to `useMigratedDataSource` is out of scope.
- Existing shared support files may only be edited additively (`bank-seed.ts` gains exports; the
  `in-memory-reconciliation.query.ts` change is a comment-only update).
- Do not run tooling on the host; always go through `docker-compose run --rm ward_tests ...`.
