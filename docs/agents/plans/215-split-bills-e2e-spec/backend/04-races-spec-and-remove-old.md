# Create bills.races.e2e-spec.ts and remove the old spec
Create `bills.races.e2e-spec.ts` with:
- the same jest.mock lines and `beforeAll`/`afterAll` shape
- a top-level describe, for example `describe('one-off bills - races (e2e)')`
- **`describe.each(CONTEXTS)('in the %s context', …)`** containing the
  `races past the pre-checks (payment read under the bill row lock)` describe (old 462-501),
  moved verbatim

Calls become `createBill(app, orgId, …)`, `provider(app, orgId)` and `addPayment(repos, …)`.
Reproduce the `repos.bills.locks` capture-before / slice-after pattern literally. Do not
replace it with an absolute count, because the lock log may now start empty.

Imports:
- `billPath`, `CONTEXTS`, `createBill` and `provider` from `./support/bills.fixtures.js`
- `addPayment` from `./support/bills.repo-queries.js`
- `beforeNextTransaction`, `buildBankTestApp`, `NOT_FOUND_BODY`, `send` and `base` from
  `./support/build-bank-test-app.js`, as used
- `type InMemoryBankRepos`

Expected: 3 declared blocks, 6 executed cases.

Then delete `bills.e2e-spec.ts` (`git rm`).

## Files to Change
- `backend/src/bank/tests/bills.races.e2e-spec.ts` — new
- `backend/src/bank/tests/bills.e2e-spec.ts` — deleted
