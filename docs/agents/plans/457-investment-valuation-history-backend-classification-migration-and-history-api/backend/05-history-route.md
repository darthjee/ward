# History route, authorization and cache

Add `GET <base>/accounts/:accountId/history.json` for both contexts.

- Query DTO bound with `@StrictQuery()`: optional `from` (`@IsCalendarDate()`) and `to`
  (`@IsLedgerDate()`). Unknown, repeated, empty or malformed values answer `400`.
- Validation order: membership guard `404`, query `400`, account id/ownership/type `404`
  (`parseId`, `AccountService.findOwned`, explicit `type === 'investment'` check), then the
  reversed range `400 VALIDATION_FAILED`.
- History query: one grouped statement returning, per date from `openingDate` to `to`, the sum of
  `amount` and the sum of `application`/`withdrawal` amounts (`NULL` is not a flow), with the date
  through `DATE_FORMAT` and sums converted to `BigInt`. A `MAX(date)` lookup only when `to` is
  omitted. Both filter by the already owner-checked `account_id` and use the existing index. Use
  `account.openingBalance`, not the ledger's derived opening amount.
- Response: every key always present, money through `formatAmount`; for an empty range all are
  `null` except `currency`, `return_unavailable_reason` and `points: []`.
- Controller: `@OwnerScopedController('bank')` in the resident `BankRoutesModule`, reads through
  `BankModuleLoader`; `@CachePolicy(CacheClass.UserScoped)`; no role decorator on the read.
- Register the query and service in the lazy `BankModule`, export the service and add it to the
  loader.
- Archived accounts are readable. Log nothing from the request or response.

Tests: response shape for currencies with 0, 2 and 3 decimals; empty range; opening-date edit
moves the series; rows before it ignored; backdated create, edit and delete change the next read;
`to` beyond the limit; personal and organization contexts with each role, non-members, other
owners, missing, malformed and each non-investment type (uniform `404`); archived read; cache
headers and owner-prefix invalidation after writes (including the scheduled sweep's). Integration
spec for the real SQL.

Relies on:
- [api.md: History route](../../../specs/investment-valuation-history/api.md#history-route)
- [api.md: Validation order](../../../specs/investment-valuation-history/api.md#validation-order)
- [security.md: Access](../../../specs/investment-valuation-history/security.md#access)
- [security.md: Privacy](../../../specs/investment-valuation-history/security.md#privacy)
- [security.md: Caching](../../../specs/investment-valuation-history/security.md#caching)
- [history-and-returns.md: Backdated writes](../../../specs/investment-valuation-history/history-and-returns.md#backdated-writes)
- [testing.md: History and returns](../../../specs/investment-valuation-history/testing.md#history-and-returns)
- [testing.md: API and authorization](../../../specs/investment-valuation-history/testing.md#api-and-authorization)

## Files to Change
- `backend/src/bank/history/dto/history-query.dto.ts` — new: strict query.
- `backend/src/bank/history/history.query.ts` — new: SQL.
- `backend/src/bank/history/history.service.ts` — new: ownership, type, range, assembly.
- `backend/src/bank/history/history-response.ts` — new: response shape and serializer.
- `backend/src/bank/history/history.controller.ts` — new: the route.
- `backend/src/bank/bank-routes.module.ts` — register the controller.
- `backend/src/bank/bank.module.ts` — providers and export.
- `backend/src/bank/bank-module.loader.ts` — `history` service.
- `backend/tests/support/bank/in-memory/in-memory-history.query.ts` — new fake for the e2e specs.
- `backend/tests/support/core/route-discovery.ts` — add `HistoryController` to `KNOWN_CONTROLLERS`.
- `backend/tests/bank/history/` — e2e (behaviour, access, cache) and integration specs.
