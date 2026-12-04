# Create bills.not-found.e2e-spec.ts
This is the only file that mixes both multipliers, so it is the one most at risk.

Structure:
- The top-level describe, for example `describe('one-off bills - not found (e2e)')`, with
  `let app`/`let repos` and the same `beforeAll`/`afterAll`.
- **`describe.each(CONTEXTS)('in the %s context', …)`**, containing:
  - the whole `recurring provider bills stay out of the one-off contract` describe (old
    382-460), including its local `seedRecurring` and its `it.each` table of 6
    recurring-only fields, both verbatim
  - the orphan `it('hides the bills of an archived provider (404, and absent from the list)')`
    (old 503-510), as a direct child of the each
- **`describe('path ids')`** (old 513-547), as a sibling of the each and outside it. Its
  `let fixtures`/`bills`, its `beforeAll` with `createOwnerFixtures(app)` and the local
  `billOf`, `ROUTES` and `describe.each(ROUTES)` x `it.each(NOT_FOUND_CASES)` all stay inside
  it. The `beforeAll` keeps its position after the app is built.

Change helper calls to pass `app` explicitly. `seedRecurring` keeps writing `repos.bills` /
`repos.billPayments` directly, so this file imports `BillPayment` from
`../entities/bill-payment.entity.js` itself.

Imports:
- from `./support/bills.fixtures.js`: `billPath`, `CONTEXTS`, `createBill`, `post`,
  `provider`, `regular`, `setup`
- from `./support/build-bank-test-app.js`: `ALICE_ORG`, `base`, `BOB`, `BOB_ORG`,
  `buildBankTestApp`, `NOT_FOUND_BODY`, `send`, `withoutTimestamp`. Keep only the ones used.
- `createOwnerFixtures`, `NOT_FOUND_CASES` and `type OwnerFixtures` from
  `./support/owner-matrix.js`
- `type InMemoryBankRepos`

Expected: 6 declared blocks, 47 executed cases ((9+1) x 2 + 27).

## Files to Change
- `backend/src/bank/tests/bills.not-found.e2e-spec.ts` — new
