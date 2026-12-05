# Rewire the support modules and drop re-exports
Make each support module import what it uses from `./bank-e2e.js`, and remove every declaration and re-export of the five values.

- `support/reconciliation-e2e.ts`: remove `export type Body` (line ~9), `export const CONTEXTS` (line ~11) and the private `uniqueName` (line ~13). Add `import { type Body, uniqueName } from './bank-e2e.js';`. `CONTEXTS` is not used inside the file, so it is simply removed. Drop `ALICE_ORG` from the `./build-bank-test-app.js` import, because it was used only by `CONTEXTS`.
- `support/account-type-e2e.ts`: remove the `Body` doc comment and `export type Body` (lines ~24-25), and the private `uniqueName` (line ~77). Import `type Body` and `uniqueName` from `./bank-e2e.js`. Check whether `ALICE_ORG` is still used in the file, and drop it from the import if not.
- `support/bill-payments.fixtures.ts`: remove `export type { Body } from './reconciliation-e2e.js';`, `export { CONTEXTS } from './reconciliation-e2e.js';`, the `ACCOUNT_NOT_FOUND` declaration and the exported `uniqueName`. Import `type Body` and `uniqueName` from `./bank-e2e.js`, the only two it uses internally.
- `support/bills.fixtures.ts`: remove `export type { Body } from './reconciliation-e2e.js';` and `export { ACCOUNT_NOT_FOUND, CONTEXTS, uniqueName } from './bill-payments.fixtures.js';`. Replace its internal imports of `uniqueName` (from bill-payments.fixtures) and `type Body` (from reconciliation-e2e) with a single import from `./bank-e2e.js`. Keep any other imports it still needs from `bill-payments.fixtures.js`.

Specs that rely on these re-exports break at this point. Steps 03 and 04 fix them, so run lint/typecheck only after step 04.

## Files to Change
- `backend/src/bank/tests/support/reconciliation-e2e.ts` — import from bank-e2e; remove `Body`/`CONTEXTS`/`uniqueName` and the now-unused `ALICE_ORG`.
- `backend/src/bank/tests/support/account-type-e2e.ts` — import from bank-e2e; remove `Body` and `uniqueName`.
- `backend/src/bank/tests/support/bill-payments.fixtures.ts` — import from bank-e2e; remove re-exports, `ACCOUNT_NOT_FOUND` and `uniqueName`.
- `backend/src/bank/tests/support/bills.fixtures.ts` — import from bank-e2e; remove re-exports.
