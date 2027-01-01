# Create and read API

`GET` list, `POST` create and `GET` detail, under `/bank` and `/orgs/:orgId/bank`.

Relies on:

- [Routes](../../../specs/recurring-transfers/api-ui.md#routes)
- [Request bodies](../../../specs/recurring-transfers/api-ui.md#request-bodies)
- [Errors](../../../specs/recurring-transfers/api-ui.md#errors)
- [Responses](../../../specs/recurring-transfers/api-ui.md#responses)
- [Ownership and roles](../../../specs/recurring-transfers/security-operations.md#ownership-and-roles)
- [Privacy](../../../specs/recurring-transfers/security-operations.md#privacy)
- [Caching](../../../specs/recurring-transfers/security-operations.md#caching)
- [Performance and memory](../../../specs/recurring-transfers/security-operations.md#performance-and-memory)
- [API tests](../../../specs/recurring-transfers/testing.md#api)

## Files to Change

In `backend/src/bank/transfer-schedules/` (new):

- `transfer-schedules.controller.ts`: thin, `@OwnerScopedController('bank')`, `@CachePolicy`,
  `@MinOrgRole`, `@StrictBody()`.
- `dto/create-transfer-schedule.dto.ts`.
- `transfer-schedule.query.ts`: owner-scoped reads through the source account (list sorted by
  status then id, 50 per page; find; count of non-stopped), plus batched account and
  occurrence-row reads. The rows must reach back to 1 January of the previous year, not only the
  late window, so a period closed before a due-day edit is seen.
- `schedule-input.ts`, `schedule-account-validator.ts`: the `422` / `409` order, uniform
  `ACCOUNT_NOT_FOUND`, decimal check skipped when the source does not resolve.
- `transfer-schedule.presenter.ts`: response shape, `next_occurrence`, `blocked_reason`.
- `transfer-schedule.service.ts`: create (100 limit counted in the transaction,
  `eligible_from` today), list, find.

Also:

- `backend/src/core/http/error-codes.ts`: `TRANSFER_SCHEDULE_LIMIT`.
- `backend/src/bank/bank.module.ts`, `bank-module.loader.ts`, `bank-routes.module.ts`: wiring.
- `backend/tests/bank/transfer-schedules/` (new): unit and e2e specs (field rules, check order,
  role matrix, foreign records, pagination, cap, cache headers, lazy loading).
- `backend/tests/support/bank/`: in-memory repositories and query fake, registration in
  `build-bank-test-app.ts`.
- `backend/tests/support/core/route-discovery.ts`: add the controller to `KNOWN_CONTROLLERS`.
- A MySQL integration spec for the query's real SQL.
