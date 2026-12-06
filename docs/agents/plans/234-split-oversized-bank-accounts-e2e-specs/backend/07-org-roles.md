# Extract org-roles fixtures

**Current file.** `org-roles.e2e-spec.ts` is 381 lines with 140 tests. Most of the size is the route/role table and the closures that build it.

**Move the setup out.** Move about 195 lines into a new `support/org-roles.fixtures.ts` (~225 lines with JSDoc):

- the `Method`, `Prepared` and `RouteCase` types
- `ROLES`
- the closures:
  - `expectOk`, `regular`, `debt`, `provider`, `providerBill`
  - `bill`, `transaction`, `statementBody`, `statement`, `skip`
  - `occurrencePath`, `perBillPath`
- the 28-entry `ROUTES` table (13 with min role ADMIN, 15 with min role USER)

**Use a factory.** The closures capture `app`, so export them through `orgRoleRoutes(getApp: () => INestApplication)`. It returns `{ ROUTES, expectOk, regular, debt, occurrencePath }`. The payment-generated transaction tests also use `expectOk`, `regular`, `debt` and `occurrencePath`.

**What stays in the spec.** The spec stays one file (~190 lines) with all 140 tests:

- "covers every route" (1)
- `describe.each(ROUTES)` (125)
- the 403 (2)
- payment-generated transaction (5)
- 404 before role check (4)
- reads stay open (3)

It also keeps its 7 `jest.mock` lines, `seedOrgRoles` in `beforeAll`, and the `hasMinRole` / `OrgRole` imports.

## Files to Change

- `backend/src/bank/tests/org-roles.e2e-spec.ts`: slimmed down to use the fixtures factory.
- `backend/src/bank/tests/support/org-roles.fixtures.ts` (new): the types, `ROLES` and the `orgRoleRoutes` factory.
