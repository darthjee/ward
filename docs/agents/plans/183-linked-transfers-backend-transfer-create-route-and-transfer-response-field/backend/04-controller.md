# TransfersController and route registration
Add the thin resident controller (mirror `bank/transactions.controller.ts`):

```ts
@OwnerScopedController('bank')            // applies InvalidatesOwner() automatically
export class TransfersController {
  @Post('accounts/:accountId/transfers.json')
  @HttpCode(201)
  @MinOrgRole(OrgRole.USER)
  @CachePolicy(CacheClass.Never)
  async create(@CurrentOwner() owner, @Param('accountId') raw, @StrictBody() dto: CreateTransferDto) {
    const id = parseId(raw);                // bad id → uniform 404
    const { transfers } = await this.loader.services();
    return transfers.create(owner, id, dto);
  }
}
```

Personal accounts are owner-only through `OwnerScopedController`, and organizations need at least the `user` role.

Register the controller in `BankRoutesModule.controllers`. Add `'TransfersController'` to `KNOWN_CONTROLLERS` in `core/tests/support/route-discovery.ts`, so that the cache-policy and min-org-role coverage specs include it. Add `transfers` to `fakeLoader()` in `bank/tests/bank-controllers.test-support.ts`.

Unit spec (mirror `transactions.controller.spec.ts`): a bad id → 404, delegation to the service with the owner, id and dto, and the decorator metadata (`CacheClass.Never`, `OrgRole.USER`).

## Files to Change
- `backend/src/bank/transfers.controller.ts` — new thin controller.
- `backend/src/bank/bank-routes.module.ts` — register `TransfersController`.
- `backend/src/core/tests/support/route-discovery.ts` — add to `KNOWN_CONTROLLERS`.
- `backend/src/bank/tests/bank-controllers.test-support.ts` — add `transfers` to `fakeLoader()`.
- `backend/src/bank/tests/transfers.controller.spec.ts` — new spec.
