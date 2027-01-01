# Batch and route

`TransferScheduleSweepService` (lazy): injectable clock fixing `today` and the 60-second limit;
up to 100 `active` ids unswept today, ordered `(lastSweptOn, id)`; handled sequentially through the
step 4 writer; `has_more` from a count of the same condition. It returns the counts and, apart from
them, the distinct owners written.

`TransferScheduleSweepController` (resident, not owner-scoped, `@Controller('bank/transfer-schedules')`,
`POST sweep.json`, `@Public()`, guard, `CachePolicy(Never)`, `200`, no body read) loads the service
through `BankModuleLoader`, records the owners on the request, returns the counts only, and declares
`InvalidatesPathsAfter` with a builder giving `/bank` for any personal owner and
`/orgs/<id>/bank` per organization.

Register the controller and guard in `BankRoutesModule`, and the service and clock in `BankModule`.

Relies on: [sweep route](../../../specs/recurring-transfers/execution.md#sweep-route),
[batching](../../../specs/recurring-transfers/execution.md#batching),
[caching](../../../specs/recurring-transfers/security-operations.md#caching),
[privacy](../../../specs/recurring-transfers/security-operations.md#privacy).

## Files to Change

- `backend/src/bank/transfer-schedules/transfer-schedule-sweep.service.ts` (new)
- `backend/src/bank/transfer-schedules/transfer-schedule-sweep.controller.ts` (new)
- `backend/src/bank/transfer-schedules/transfer-sweep-invalidation.ts` (new)
- `backend/src/bank/bank-module.loader.ts`
- `backend/src/bank/bank.module.ts`
- `backend/src/bank/bank-routes.module.ts`
- `backend/tests/support/core/route-discovery.ts` (`KNOWN_CONTROLLERS`)
- `backend/tests/bank/transfer-schedules/transfer-schedule-sweep.service.spec.ts` (new: 100 cap,
  time limit, ordering, counts, owners)
