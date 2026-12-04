# Add pay spec

Create `bill-payments.pay.e2e-spec.ts` with top-level title `bill payments - pay (e2e)`. Inside `describe.each(CONTEXTS)`, copy in:

- `describe('pay')`, original lines 116–316
- `describe('races past the pre-checks (re-checked under row locks inside the write)')`, lines 318–370, with its local `archiveNow`

Module scope:

- The six `jest.mock` lines (original 21–26), verbatim.
- Imports:
  - `INestApplication` (as a type)
  - `todayUtc` from `../ledger-date.js` and `addDays` from `../occurrence-generator.js`, used in pay only
  - From `./support/build-bank-test-app.js`: `ALICE`, `BOB`, `beforeNextTransaction`, `buildBankTestApp`, `NOT_FOUND_BODY`, `withoutTimestamp`, plus anything else actually used
  - `InMemoryBankRepos` (as a type)
  - `ownerKeysIn`
  - The fixtures helpers the blocks use, and `ledgerOf`/`billOf` from repo-queries
- No unused imports, and `import/order` respected.

Each spec declares its own `let app` and `let repos`, filled in its own `beforeAll`, with `afterAll` closing the app (copy lines 107–113).

When copying the block bodies:

- Rewrite helper calls to pass `app` first: `pay(app, orgId, …)`, `regular(app, orgId)`, and so on.
- Rewrite the readers to pass `repos` first: `billOf(repos, id)`, `ledgerOf(repos, id)`.
- The races block keeps reading `repos.accounts.rows`, `repos.accounts.locks`, `repos.billPayments.rows`, `repos.bills.rows` and similar fields inline.

## Files to Change

- `backend/src/bank/tests/bill-payments.pay.e2e-spec.ts`: new
