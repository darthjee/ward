# Create the bank-e2e module
Add `backend/src/bank/tests/support/bank-e2e.ts`. It holds only the five shared values, with exactly today's definitions:

- `/** A JSON request body / extra account fields. */` followed by `export type Body = Record<string, unknown>;`. The doc comment is carried over from `account-type-e2e.ts`.
- `export const CONTEXTS: Array<[string, number | null]> = [['Personal', null], ['organization', ALICE_ORG]];`
- ``export const uniqueName = (label: string): string => `${label} ${Math.random().toString(36).slice(2)}`;``
- `export const ACCOUNT_NOT_FOUND = { error: { code: 'ACCOUNT_NOT_FOUND', message: 'account not found' }, statusCode: 422 };`
- `export const CURRENCY_MISMATCH = { error: { code: 'CURRENCY_MISMATCH', message: 'currency mismatch' }, statusCode: 422 };`

Its only import is `import { ALICE_ORG } from './build-bank-test-app.js';`. Keeping it a leaf module means it cannot form an import cycle with the other support files. Do not import from any other support file.

## Files to Change
- `backend/src/bank/tests/support/bank-e2e.ts` — new file holding the single declarations.
