# Backend Plan: Extract shared bank e2e harness for account-type specs

Main plan: [plan.md](plan.md)

## Overview
`provider-expense-accounts.e2e-spec.ts`, `investment-accounts.e2e-spec.ts` and
`debt-accounts.e2e-spec.ts` (all in `backend/src/bank/tests/`) carry near-identical
`uniform 404`, `caching` and (debt/investment only) request-logging blocks. This plan moves
those blocks into `backend/src/bank/tests/support/account-type-e2e.ts` and replaces each copy
with one call. No production source changes; no tests added, removed, renamed or relaxed.

## Context
Current layout (line numbers from exploration, may drift slightly):

| | provider-expense | investment | debt |
|---|---|---|---|
| main describe | `'provider-expense accounts (e2e)'` | `'investment accounts (e2e)'` | `'debt accounts (e2e)'` |
| create helper | `createProvider` (name label `'Accountant'`) | `createInvestment` (`'CDB'`) | `createDebt` (`'Loan'`) |
| routes | `PROVIDER_ROUTES` (7) | `INVESTMENT_ROUTES` (7) | `DEBT_ROUTES` (6) |
| `uniform 404` | 545–590 | 444–489 | 427–470 |
| `caching` | 592–613 | 491–512 | 472–493 |
| logging describe | none | 516–552 | 496–530 |

Runtime `it` count in the shared blocks: `uniform 404` = 1 + routes×9 (`NOT_FOUND_CASES`) + 2
(provider/investment 66, debt 57); `caching` = 2; logging = 1.

### Deviations from the issue's API sketch (resolved here)
Exploration found gaps between the issue's proposed signatures and the code. Resolutions:

1. **`repos` access** — `changed nothing` asserts `repos.accounts.rows.find(...)?.archivedAt` is
   null, which the harness keeps owning. `describeUniform404` therefore also takes a
   `getRepos: () => InMemoryBankRepos` getter (same rationale as `getApp`: assigned in the
   spec's `beforeAll`). `assertUnchanged(id)` keeps only the type-specific part.
2. **Caching has two tests** — the harness implements both
   `it('sends X-Cache-Allow and the user-scoped Cache-Control on GETs')` (uses `create(null)`,
   GETs `/bank/accounts.json?type=<type>` and `/bank/accounts/${id}.json`, asserts
   `x-cache-allow === 'true'`, `x-skip-cache` undefined, `cache-control === 'private, no-store'`)
   and `it('marks writes as never')` (POST `{ type, name: uniqueName('Cache') }` → 201, PATCH
   `/bank/accounts/${id}.json` with `patchBody` → 200 via `send(...)`, asserts
   `x-skip-cache === 'true'` and `cache-control === 'no-store'` on both).
3. **`uniqueName`** — defined privately (non-exported) in the harness; each spec keeps its own
   local copy (it is used by type-specific scenarios). Sharing it across the 12+ bank specs is
   out of scope.
4. **Fixtures typing** — the harness builds fixtures with the same `as OwnerFixtures` cast the
   specs use today (no `transactions`), so `NOT_FOUND_CASES[].accountId` keeps working.
5. **Console spies** — the harness keeps its own 5-method list
   (`debug`, `info`, `log`, `warn`, `error`). Do NOT reuse
   `src/core/tests/console-spies.test-support.ts`, which omits `log` (would relax an assertion).

### Final harness API
```ts
describeUniform404({ type, label, routes, getApp, getRepos, create, assertUnchanged })
describeCaching({ type, getApp, create, patchBody })
describeRequestLogging({ title, exercise, secrets })
```
- `type: string` — `'provider_expense' | 'investment' | 'debt'`.
- `label: string` — `'provider' | 'investment' | 'debt'`, used in
  `'answers the identical 404 on the <label> list and create for a non-member :orgId'`.
- `routes: Array<[string, Method, (prefix: string, id: number|string) => string, object?]>` —
  the spec's `<TYPE>_ROUTES` table; export the `Method`/route-tuple types from the harness so
  specs can annotate their tables with them (specs may keep local `Method`/`Body` aliases if
  still used elsewhere).
- `create(orgId: number|null, fields?: Body, user?: string): Promise<Record<string, unknown> & { id: number }>`.
- `assertUnchanged(id: number): void`.
- `patchBody: Body`.
- `exercise(app: INestApplication): Promise<void>`; `secrets: string[]`; `title: string`.

`describeUniform404` and `describeCaching` must be called inside the spec's main
`describe('<type> accounts (e2e)')` (after its `beforeAll`), so titles stay nested exactly as
today: `describe('uniform 404')` / `describe('caching')`. `describeRequestLogging` is called at
module top level and emits `describe(title)` with its own boot
(`buildBankTestApp({ WARD_LOG_LEVEL: 'debug' })`, 30_000 timeout), `afterAll(app.close())` and
`it('never logs request or response bodies')`.

## Steps

- [01 — Capture baseline test titles](backend/01-capture-baseline-titles.md)
- [02 — Add the shared harness](backend/02-add-account-type-harness.md)
- [03 — Migrate debt-accounts spec](backend/03-migrate-debt-accounts.md)
- [04 — Migrate investment-accounts spec](backend/04-migrate-investment-accounts.md)
- [05 — Migrate provider-expense-accounts spec](backend/05-migrate-provider-expense-accounts.md)
- [06 — Verify title parity and run CI checks](backend/06-verify-parity-and-ci.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Never run `yarn`/`node` on the host; always via `docker-compose run --rm ward_tests ...`.
- Every relative import uses the `.js` extension (NodeNext).
- Each spec keeps its own `jest.mock` declarations at the top — do not move them (hoisting is
  per-file under `@swc/jest`).
- `support/*.ts` is NOT under the ESLint spec override: `max-lines: 300` (warn) and jsdoc rules
  apply. Add JSDoc to the three exported functions and their option interfaces, and keep the
  harness under 300 lines. It is also included in coverage (`collectCoverageFrom` does not
  exclude `tests/support`); it is fully exercised by the three specs.
- This is the first support file that declares `describe`/`it`; Jest globals are already used in
  other support files, and `testRegex` (`.(spec|e2e-spec).ts`) will not collect it as a test.
- Type-specific fixtures (`CONTEXTS`, `<TYPE>_ROUTES`, `DEFAULT_*`, `FULL_*`, etc.) stay local.
  `CONTEXTS` also exists in `support/reconciliation-e2e.ts`, but consolidating it is out of scope.
- `accounts.e2e-spec.ts` is out of scope (see issue).
- The PR description must list the per-file `it()` count before/after (from Step 01/06).
