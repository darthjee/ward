# Create bills.crud.e2e-spec.ts
Create the file in the #214 shape:
- Imports, in `import/order`.
- The three existing `jest.mock` lines, copied unchanged: `../ledger.query.js`,
  `../account-balances.query.js` and `../provider-bills-summary.query.js`.
- A module-scope `const CURRENCY_MISMATCH`, moved from the old line 28. This is its only
  declaration.
- A top-level describe, for example `describe('one-off bills - crud (e2e)')`, containing
  `let app`/`let repos` and the same `beforeAll` (30_000) and `afterAll`.
- Then **`describe.each(CONTEXTS)('in the %s context', (_context, orgId) => { … })`**,
  containing `create and show`, `list`, `update` and `delete` (old lines 84-380), moved
  verbatim.

Change the helper calls only to pass `app` / `repos` explicitly, for example
`provider(app, orgId)`, `createBill(app, orgId, …)` and `addPayment(repos, …)`. Keep
everything else verbatim:
- the `it.each` of 12 invalid bodies
- the inline recurring-field `for` loop in `update`
- the generic-422 account-id lists
- all cache header assertions

Imports needed:
- from `./support/bills.fixtures.js`: `ACCOUNT_NOT_FOUND`, `billPath`, `CONTEXTS`,
  `createBill`, `post`, `provider`, `regular`, `setup`, `uniqueName`
- from `./support/bills.repo-queries.js`: `addPayment`
- from `./support/build-bank-test-app.js`: `ALICE`, `ALICE_ORG`, `base`, `BOB`,
  `buildBankTestApp`, `createAccount`, `send`, `withoutTimestamp`. Keep only the ones the
  moved code uses, because lint will flag unused imports.
- `ownerKeysIn` from `./support/owner-matrix.js`
- `type InMemoryBankRepos`

Expected: 22 declared blocks, 66 executed cases.

## Files to Change
- `backend/src/bank/tests/bills.crud.e2e-spec.ts` — new
