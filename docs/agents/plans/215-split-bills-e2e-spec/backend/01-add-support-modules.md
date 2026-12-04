# Add bills support modules
Create the two thin support modules that the three split specs share. Model their shape on
`support/bill-payments.fixtures.ts` and `support/bill-payments.repo-queries.ts`.

`support/bills.fixtures.ts`:
- Imports:
  - `import type { INestApplication } from '@nestjs/common'`
  - `ALICE`, `base`, `createAccount`, `send` from `./build-bank-test-app.js`
  - `type Body`
  - `uniqueName`
- Re-exports:
  - `export type { Body } from './reconciliation-e2e.js'`
  - `export { ACCOUNT_NOT_FOUND, CONTEXTS, uniqueName } from './bill-payments.fixtures.js'`
- Constants: `export const DUE_DATE = '2026-03-10'` and `export const PAID_AMOUNT = 15050n`.
- Builders, moved verbatim from lines 37-60 of the old spec. Add `app: INestApplication` as
  the first parameter wherever the old closure used `app`, and thread it through the internal
  calls (`setup` → `provider`/`regular`, `createBill` → `setup`/`post`):
  - `provider(app, orgId, fields = {}, user = ALICE)`
  - `regular(app, orgId, fields = {}, user = ALICE)`
  - `post(app, orgId, body, user = ALICE)`
  - `billPath(orgId, id)`, which takes no `app`
  - `setup(app, orgId)`, which uses `DUE_DATE` in place of the literal `'2026-03-10'`
  - `createBill(app, orgId, fields = {})`
- Add a short header comment like #214's: the builders read only `app`, and the repo access
  lives in `bills.repo-queries.ts`.

`support/bills.repo-queries.ts`:
- Imports: `type InMemoryBankRepos` from `./in-memory-bank-repos.js`, `DUE_DATE` and
  `PAID_AMOUNT` from `./bills.fixtures.js`, and `BillPayment` from
  `../../entities/bill-payment.entity.js`.
- `export const addPayment = (repos, sourceAccountId, billId, status: 'paid' | 'skipped')`.
  Move its body verbatim from lines 61-73. Replace the `dueDate`/`paidOn` date literal with
  `DUE_DATE` and `15050n` with `PAID_AMOUNT`, with no change in values.

## Files to Change
- `backend/src/bank/tests/support/bills.fixtures.ts` — new: re-exports, constants and the `app`-first builders
- `backend/src/bank/tests/support/bills.repo-queries.ts` — new: `addPayment(repos, …)`
