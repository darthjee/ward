# Backend Plan: Backend: Transaction categoryId & refund detection

Issue: [387-backend-transaction-categoryid-refund-detection.md](../../issues/387-backend-transaction-categoryid-refund-detection.md)

Main plan: [plan.md](plan.md)

## Overview
Make `category_id` writable and readable on transactions, validate it against the active owner,
and treat a positive row with an expense-kind category on a provider-expense account as a refund
in the accountant hand-off.

## Context
The column, index, FK (`ON DELETE RESTRICT`), `Transaction.categoryId`, the delete guard and the
`Category` registration in `bank.module.ts` / `bank-routes.module.ts` already exist (#386).

"Charge" is currently encoded in five places, all of which change:

1. `previewSql` in `bank/accountant/accountant-charges.query.ts`
2. `isHandOffCharge` in `bank/accountant/accountant.service.ts`
3. `handOffMark` in `bank/transactions/transaction-response.ts`
4. `clearMarkOnPayment` in `bank/transactions/transaction-edit-rules.ts`
5. `backend/tests/support/bank/in-memory/in-memory-accountant-charges.query.ts`

## Steps

- [01 — Category validation and errors](backend/01-category-validation-and-errors.md)
- [02 — Refund predicate, DTOs and responses](backend/02-predicate-dtos-and-responses.md)
- [03 — Write paths and mark clearing](backend/03-write-paths-and-mark-clearing.md)
- [04 — Accountant hand-off](backend/04-accountant-hand-off.md)
- [05 — Tests](backend/05-tests.md)
- [06 — Documentation](backend/06-documentation.md)

## CI Checks
Run from the repository root.

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- `max-lines` is 300 (blanks and comments counted) and `bank/transfers/transfer-pair.writer.ts`
  is at 295: keep its change minimal and put the FK error mapping in `TransactionService`.
- A category is per row: never mirror it to a transfer counterpart.
- No new route, so no Navi change. The issue adds user input and a response field, so a
  `security` and `data-access` review is due after implementation.
- `include_sent=true` will not list a sent row that stopped being a refund, because the preview
  filters on the current classification. Its mark stays visible in the ledger.
- The hand-off UI wording and the frontend picker are out of scope (#389).
