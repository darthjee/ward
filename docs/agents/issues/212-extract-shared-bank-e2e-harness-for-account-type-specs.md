# Issue: Extract shared bank e2e harness for account-type specs

## Description

Part of #211 (reduce spec file size). Owner: backend agent.

`backend/src/bank/tests/provider-expense-accounts.e2e-spec.ts` (32 KB), `investment-accounts.e2e-spec.ts` (27 KB) and `debt-accounts.e2e-spec.ts` (25 KB) repeat the same account-type e2e skeleton.

## Problem

The three specs share the same layout: `uniqueName`, path builders, `describe.each(CONTEXTS)`, a `uniform 404` block driven by `support/owner-matrix.ts`, and a `caching` block. The `uniform 404` and `caching` blocks are near-identical in all three files. They differ only in the account `type`, the fixture creator, the per-type "changed nothing" assertion, and the PATCH body used in the caching write check. `debt-accounts` and `investment-accounts` also each have a second top-level `<type> accounts request / response logging (e2e)` describe with the same boot, spy and assert scaffolding. `provider-expense-accounts` does not have one.

All three specs already import from `support/` (`owner-matrix.js`, `in-memory-ledger.query.js`, `in-memory-bank-repos.js`).

## Expected Behavior

- One shared harness `backend/src/bank/tests/support/account-type-e2e.ts` produces the `uniform 404`, `caching` and request-logging blocks.
- Each account-type spec keeps only its type-specific scenarios, plus one call per shared block.
- The generated `describe`/`it` titles are identical to today's, so the per-file `it()` count and titles are preserved.

## Solution

### Harness API

Each block is a function taking an options object (no per-type setup variants):

```ts
// backend/src/bank/tests/support/account-type-e2e.ts
describeUniform404({ type, label, routes, getApp, create, assertUnchanged })
describeCaching({ type, getApp, create, patchBody })
describeRequestLogging({ title, exercise, secrets })
```

- `getApp` is a getter, because the app is built in each spec's `beforeAll`.
- `type` is the API account type (`provider_expense`, `investment`, `debt`), used in `?type=` query strings and create payloads.
- `label` is the noun in the non-member test title (`provider`, `investment`, `debt`): "answers the identical 404 on the <label> list and create for a non-member :orgId".
- `create(orgId, attrs?, user?)` builds the owner fixtures (`alicePersonal`, `aliceOrg`, `bobPersonal`, `bobOrg`) through the type-specific helper.
- `routes` is the spec's existing `<TYPE>_ROUTES` table that drives the `NOT_FOUND_CASES` matrix from `support/owner-matrix.ts`. The harness also covers the non-member `:orgId` list/create check and the "has the standard not-found body" check.
- `assertUnchanged(id)` holds the type-specific "changed nothing" assertions, e.g. `detailsOf(id)?.dueDay` for debt, or `forAccountant`/`providerTaxId` plus no transactions for provider-expense. The harness still asserts `archivedAt` is null for every fixture.
- `patchBody` is the type-specific PATCH payload, e.g. `{ debt: { due_day: 3 } }`. The harness POSTs `{ type, name: uniqueName('Cache') }` and then PATCHes with `patchBody`, and asserts `X-Skip-Cache: true` and `Cache-Control: no-store` on both.
- `describeRequestLogging` owns the app boot (`buildBankTestApp({ WARD_LOG_LEVEL: 'debug' })`, 30 s timeout), `afterAll` close, the console spies on `debug/info/log/warn/error`, and the "never contains marker" assertions. `title` is the top-level describe title (e.g. `debt accounts request / response logging (e2e)`). `exercise: async (app) => { ... }` is the spec's own request sequence, with its payloads and expected statuses. `secrets` lists the markers that must never appear in console output.

### Migration

- `debt-accounts.e2e-spec.ts` and `investment-accounts.e2e-spec.ts` migrate `uniform 404`, `caching` and the request-logging describe.
- `provider-expense-accounts.e2e-spec.ts` migrates `uniform 404` and `caching` only. It has no logging block, and none is added.
- Type-specific fixtures (`DEFAULT_DEBT`, `FULL_DEBT`, `FULL_DEBT_RESPONSE`, `CONTEXTS`, `<TYPE>_ROUTES`, etc.) stay local unless two or more files use them.

### Out of scope

- `backend/src/bank/tests/accounts.e2e-spec.ts` is not among #211's nine files. Its 404 block lives inside `owner context`, and its caching block also asserts `x-cache-invalidate`. It may adopt the harness later.
- Adding a logging test to `provider-expense-accounts`. This is a pure refactor, so no new tests are added.
- `jest.mock` hoisting. Each spec keeps its own `jest.mock` declarations. A shared helper was considered and dropped:
  - The mock sets are not uniform: the 23 bank e2e files declare 3–7 mocks each, mixing `ledger.query`, `account-balances.query`, `provider-bills-summary.query`, `transfer-counterpart.query`, `reconciliation.query`, `accountant-charges.query` and `payment-generated.query`.
  - `@swc/jest` compiles to CommonJS and hoists `jest.mock` only within the calling file. A shared helper would have to be a side-effect module imported first, with paths relative to `support/`. An import reorder (e.g. lint autofix) would silently break the mocks.

### Sequencing

Independent. The bill-payments and bills e2e splits do not depend on this issue.

### Acceptance rules

- Every `it()` block present before the change still exists after it, with the same title. The PR states the count per original file.
- No test is deleted and no assertion is relaxed.
- At most three split files per domain; axes over that cap are merged. Split axes follow existing `describe` boundaries.
- Naming: `<domain>.<axis>.spec.ts` / `<domain>.<axis>.e2e-spec.ts` / `<domain>.<axis>.integration-spec.ts`, kebab-case.
- Every relative import uses the `.js` extension (ES Modules, NodeNext).
- A fixture stays local unless two or more files use it; the change that adds the second consumer moves it to `support/`. Mutated fixtures are exported as factories, others as constants.
- Shared setup that needs a per-file override takes an options object, not a second setup function.
- No production source file changes; only `tests/` directories.
- `docker-compose run ward_tests yarn coverage`, `docker-compose run --rm ward_tests yarn test:integration` and `docker-compose run ward_tests yarn lint` are green.

## Benefits

- Removes roughly 80–120 duplicated lines from each of the three largest account-type specs.
- A future change to the 404 contract, cache headers or logging policy is made in one place.
