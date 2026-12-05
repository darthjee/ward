# Backend Plan: Consolidate shared bank e2e constants

Main plan: [plan.md](plan.md)

## Overview
Create `backend/src/bank/tests/support/bank-e2e.ts` as the only home for five shared e2e values. Point the support modules at it, drop their re-exports, and replace every local declaration and every re-export import in the specs with an import from `./support/bank-e2e.js`. This is test-only: no production code, data, caching or memory impact.

## Context
Part of #211 (reduce spec file size), split out of #215. Today the values are declared many times over (identical copies) and re-exported through a chain: `reconciliation-e2e.ts` → `bill-payments.fixtures.ts` → `bills.fixtures.ts`. As a result, specs import shared constants from unrelated domain modules.

Current definitions (all copies are identical):

```ts
type Body = Record<string, unknown>;
const CONTEXTS: Array<[string, number | null]> = [['Personal', null], ['organization', ALICE_ORG]];
const uniqueName = (label: string): string => `${label} ${Math.random().toString(36).slice(2)}`;
const ACCOUNT_NOT_FOUND = { error: { code: 'ACCOUNT_NOT_FOUND', message: 'account not found' }, statusCode: 422 };
const CURRENCY_MISMATCH = { error: { code: 'CURRENCY_MISMATCH', message: 'currency mismatch' }, statusCode: 422 };
```

`ALICE_ORG` is exported from `support/build-bank-test-app.ts` (`export const ALICE_ORG = 3;`).

## Steps

- [01 — Create the bank-e2e module](backend/01-create-bank-e2e-module.md)
- [02 — Rewire the support modules and drop re-exports](backend/02-rewire-support-modules.md)
- [03 — Replace local declarations in specs](backend/03-replace-local-declarations.md)
- [04 — Repoint specs that used the re-exports](backend/04-repoint-reexport-consumers.md)
- [05 — Verify](backend/05-verify.md)

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Never run yarn on the host. Always go through `docker-compose run`.
- Relative imports use `.js` suffixes (NodeNext). `import/order` alphabetizes module paths case-insensitively, with no blank lines between groups. `./support/bank-e2e.js` sorts before `./support/bill-payments.fixtures.js`, `./support/bills.fixtures.js` and `./support/build-bank-test-app.js`. Inside `support/`, `./bank-e2e.js` sorts first among siblings.
- After the local declarations are removed, a spec may no longer need `ALICE_ORG` (it was only used by `CONTEXTS`). Drop any import that becomes unused, so the unused-import lint rule passes.
- `bank-e2e.ts` falls inside coverage collection, like the other `tests/support/*.ts` files. Every export is used, so coverage should not drop.
- Other specs use `'ACCOUNT_NOT_FOUND'` and `'CURRENCY_MISMATCH'` only as string literals (for example in transfers, provider-bills and `transfer.service.spec`). Those are not declarations and are out of scope.
