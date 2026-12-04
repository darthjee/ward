# Backend Plan: Split bills e2e spec

Main plan: [plan.md](plan.md)

## Overview
Pure test refactor inside `backend/src/bank/tests/`. Split the one-off bill CRUD e2e spec
along its existing `describe` boundaries into three files. Move the helpers that two or more
of the new files share into `support/bills.fixtures.ts` (builders take `app` first) and
`support/bills.repo-queries.ts` (`addPayment` takes `repos` first). Nothing outside `tests/`
changes. No existing support module or other spec changes either.

## Context
- The current file has a single outer `describe('one-off bills (e2e)')`, one `beforeAll`
  (`buildBankTestApp()`, 30_000) and one `afterAll`. It also has local helpers that close over
  `app`/`repos` (lines 37-73).
- The `describe.each(CONTEXTS)('in the %s context')` block spans lines 83-511. It contains:
  - `create and show` 84-188
  - `list` 190-233
  - `update` 235-349
  - `delete` 351-380
  - `recurring provider bills stay out of the one-off contract` 382-460, which has a local
    `seedRecurring`
  - `races past the pre-checks (payment read under the bill row lock)` 462-501
  - the orphan `it('hides the bills of an archived provider …')` 503-510, a direct child of
    the each
- `describe('path ids')` (513-547) is a sibling of the each. Its own `beforeAll` calls
  `createOwnerFixtures(app)`, and it runs `ROUTES` (3) x `NOT_FOUND_CASES` (9) = 27 cases once.
- Baseline counts:
  - 31 declared `it`/`it.each` blocks.
  - 46 executed cases per context, x2 = 92, plus 27 = **119 executed**.
- Expected per file:

  | File | Declared | Executed |
  |---|---|---|
  | crud | 22 | 66 |
  | not-found | 6 | 47, i.e. (9+1) x 2 + 27 |
  | races | 3 | 6 |

- #214 precedent (`bill-payments.*.e2e-spec.ts`):
  - Imports come first, in this order: `import type { INestApplication } from '@nestjs/common'`,
    the `./support/*.js` imports in alphabetical order, then `../entities/*.js`.
  - The `jest.mock` lines follow the imports.
  - Each file has a distinct top-level describe with `let app; let repos`, the same
    `beforeAll`/`afterAll`, and then `describe.each(CONTEXTS)`.
  - Helpers are called as `provider(app, orgId)` and `billOf(repos, id)`.

## Steps

- [01 — Add bills support modules](backend/01-add-support-modules.md)
- [02 — Create bills.crud.e2e-spec.ts](backend/02-crud-spec.md)
- [03 — Create bills.not-found.e2e-spec.ts](backend/03-not-found-spec.md)
- [04 — Create bills.races.e2e-spec.ts and remove the old spec](backend/04-races-spec-and-remove-old.md)
- [05 — Verify equivalence](backend/05-verify-equivalence.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- **Primary risk: a lost wrapper.** Each new file must recreate `describe.each(CONTEXTS)`
  literally. In `not-found`, `path ids` must stay outside that wrapper.
  - If the total is 92 + 27 = 119, the split is correct.
  - If the total is about half of that, a wrapper was dropped.
  - If the total is 146, `path ids` was moved inside a wrapper.
- Do not redeclare `CONTEXTS`, `uniqueName`, `ACCOUNT_NOT_FOUND` or `Body`. Re-export them
  from `bill-payments.fixtures.ts` (`CONTEXTS`/`Body` originate in `reconciliation-e2e.ts`).
- Do not reuse the `bill-payments` `provider`/`regular`/`createBill`. Their inputs differ:
  - `regular` adds `opening_date`.
  - `provider` names the account `Vivo`.
  - `createBill` has a different signature.
- `CURRENCY_MISMATCH`, `seedRecurring`, `ROUTES`, the `path ids` `billOf`, and both
  recurring-only-field lists stay local, verbatim, at their current sites.
- Keep the three existing `jest.mock` lines per file. Do not add the extra mocks that the
  bill-payments specs use.
- Never run yarn/node on the host. Use `docker-compose run --rm ward_tests …`.
