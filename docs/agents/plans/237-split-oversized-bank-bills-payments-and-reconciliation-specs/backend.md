# Backend Plan: Split oversized bank bills, payments and reconciliation specs

Main plan: [plan.md](plan.md)

## Overview
Part of epic #232. The goal is that every spec listed in the issue, and every file it is split into, is 300 lines or fewer. This unblocks #241, which re-enables `max-lines` for specs. Split each file by its top-level `describe` blocks, using the dotted naming convention. Only the closures, fakes and helpers that are shared across the new files move into **new** support files in `backend/src/bank/tests/support/`. Existing support files may only be edited additively. No production class is split: none of these specs is large because its class under test does too much.

## Context
Current sizes:
- `provider-bills.e2e-spec.ts` 477
- `bills.crud.e2e-spec.ts` 326
- `bill-payments.pay.e2e-spec.ts` 308
- `bill-payments.undo.e2e-spec.ts` 303
- `reconciliations.e2e-spec.ts` 423
- `bill-payment.writer.spec.ts` 495
- `reconciliation.service.spec.ts` 400

The sibling issues #234–#236 used the same approach:
- The original file stays as the "core" spec, and the other behaviors move into `<subject>.<aspect>.(e2e-)spec.ts` files.
- Each e2e file repeats its own `jest.mock(...)` lines and `beforeAll(buildBankTestApp)` / `afterAll`.

`backend/jest.config.mjs` uses `testRegex: '.*\\.(spec|e2e-spec)\\.ts$'` under `src`, so new spec files run automatically. Support files must **not** end in `.spec.ts`.

## Steps

- [01 — Split provider-bills e2e spec](backend/01-split-provider-bills-e2e.md)
- [02 — Split bills CRUD e2e spec](backend/02-split-bills-crud-e2e.md)
- [03 — Split bill-payments pay e2e spec](backend/03-split-bill-payments-pay-e2e.md)
- [04 — Split bill-payments undo e2e spec](backend/04-split-bill-payments-undo-e2e.md)
- [05 — Split reconciliations e2e spec](backend/05-split-reconciliations-e2e.md)
- [06 — Split BillPaymentWriter unit spec](backend/06-split-bill-payment-writer-spec.md)
- [07 — Split ReconciliationService unit spec](backend/07-split-reconciliation-service-spec.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)

## Notes
- **Test count must be identical.** Before starting, record the total test count from `yarn test src/bank/tests` (or `yarn coverage`), and the per-file counts for the seven files. After the split, the summed counts must match. Every `it`, `it.each` and `describe.each` context must be preserved verbatim; only its location changes.
- **Coverage must not decrease.** Compare the `yarn coverage` summary before and after.
- When a `describe` block moves, keep its title text, apart from the top-level suite title of the new file. Keep the `describe.each(CONTEXTS)` wrapping, so every context still runs every case.
- Line estimates come from exploration. If a file still ends up over 300 lines, move one more `describe` block out, or extract more shared setup into the step's new support file.
- New support files are subject to the `max-lines: 300` lint rule. Add short JSDoc to exported helpers.
- Do not touch the calendar specs; they are covered by #238. Other #232 sub-issues run in parallel, so do not rename or restructure existing shared support files.
