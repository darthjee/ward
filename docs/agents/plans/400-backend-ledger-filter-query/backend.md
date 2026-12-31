# Backend Plan: Backend ledger filter query

Main plan: [plan.md](plan.md)

## Overview
Strict query validation plus parameterized filtering in the existing ledger query.

## Context
See the issue for the contract. The frontend today sends only `?page=N`, so strict validation
breaks no caller.

## Implementation Steps

### Step 1 — Validation, query and wiring
- Add `StrictQuery()` next to `StrictBody()` in `core/validation/strict-validation.pipe.ts`,
  built with `createParamDecorator` over `request.query` and `StrictValidationPipe`. A plain
  `@Query(pipe)` is not enough: the global `ValidationPipe({ whitelist: true })` runs first and
  silently strips unknown keys.
- Add `ListLedgerQueryDto`: `page` with `@Allow()` (still parsed by `parsePage`), `date_from` and
  `date_to` with `@IsOptional()` + `@IsCalendarDate()` (an empty value answers 400), `q` with
  `@Transform(trimToNull)`, `@IsString()`, `@MaxCodePoints(255)`.
- Reject a reversed range in the controller, before any account read (equal dates are allowed).
- `LedgerQuery`: a `LedgerFilter` type and one predicate builder shared by the count and page SQL.
  In the page query, apply it in the outer query (on `ledger.sort_date`, `ledger.description`,
  `ledger.notes`, `ledger.counterparty`), never inside the window subquery. Text uses
  `LOCATE(LOWER(?), LOWER(column))`. With no filter, SQL and params stay identical.
- `TransactionService.ledger` takes the filter and passes it to `count` and `page`.
  `before_anchor`, `openingEffective` and `lastReconciledDate` stay unfiltered.
- Update the in-memory ledger fake and existing specs; add specs for the DTO, decorator and SQL,
  and real-MySQL integration specs for balances across filtered pages.

### Step 2 — E2e coverage and docs
- E2e specs: unknown, repeated, array and malformed params; literal `%`/`_`; Personal and
  organization scope; foreign and wrong-context 404s; empty sets; page past the last.
- Docs: `docs/agents/backend/routes/bank/transactions.md` (route row and ledger envelope) and
  `docs/agents/modules/bank/transactions.md` (Ledger section).

## Files to Change
- `backend/src/core/validation/strict-validation.pipe.ts` — `StrictQuery()`
- `backend/src/bank/transactions/dto/list-ledger-query.dto.ts` — new DTO and range assert
- `backend/src/bank/transactions/transactions.controller.ts` — use the DTO
- `backend/src/bank/transactions/transaction.service.ts` — pass the filter (keep under 300 lines)
- `backend/src/bank/transactions/ledger.query.ts` — filter predicates
- `backend/tests/` — unit, integration and e2e specs, plus the in-memory fake
- `docs/agents/backend/routes/bank/transactions.md`, `docs/agents/modules/bank/transactions.md`

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage`
- `backend`: `docker-compose run --rm ward_tests yarn test:integration`
- `backend`: `docker-compose run ward_tests yarn lint`

## Notes
- Filtering inherits the column collation; under the MySQL 8 default it is accent-insensitive as
  well as case-insensitive. Accept and document it.
- No cache or Navi change: the route stays user-scoped and the query is part of the cache key.
- A non-member with a bad query still gets 404 (guard runs before pipes).
