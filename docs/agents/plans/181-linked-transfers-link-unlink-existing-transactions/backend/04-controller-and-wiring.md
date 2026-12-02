# Service, controller and module wiring

- `TransferService` (from #183) gains `link(owner, accountId, transactionId, dto)` and
  `unlink(owner, accountId, transactionId)` delegating to the writer.
- New thin resident `TransferLinksController` (`@OwnerScopedController('bank')`, sibling of #183's
  controller to keep both small) with:
  - `@Post('accounts/:accountId/transactions/:transactionId/transfer.json')`,
    `@MinOrgRole(OrgRole.USER)`, `@CachePolicy(CacheClass.Never)`, `@HttpCode(201)`, ids through
    `parseId`, body through `@StrictBody() LinkTransferDto`.
  - `@Delete(...)` same path, same decorators, `@HttpCode(HttpStatus.NO_CONTENT)`.
  - Reaches the service through `BankModuleLoader` (`transfers` entry, added by #183).
- Register the writer and resolver as providers in `bank.module.ts`; register the controller in
  `bank-routes.module.ts`.
- Ensure `cache-policy.coverage.spec.ts` sees both routes with `Never`.

## Files to Change
- `backend/src/bank/transfer.service.ts` — `link` / `unlink`
- `backend/src/bank/transfer-links.controller.ts` — new controller
- `backend/src/bank/bank.module.ts` — providers
- `backend/src/bank/bank-routes.module.ts` — controller
- `backend/src/bank/bank-module.loader.ts` — `transfers` entry if #183 didn't add it
- `backend/src/bank/tests/transfer.service.spec.ts` — service delegation specs
