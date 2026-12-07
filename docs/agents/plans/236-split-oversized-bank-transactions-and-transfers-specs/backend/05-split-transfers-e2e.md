# Add transfer e2e support and split transfers.e2e-spec.ts

`transfers.e2e-spec.ts` is 313 lines with 16 `it`.

**Header (lines 1–68):** jest.mocks, `errorBody`, `transfersPath`, `ledgerPath`, `body`,
`account`, `post`, `ledger`, `archive`, `written`.

**Structure:** `describe('bank transfer routes (e2e)')` contains:
- `describe.each(CONTEXTS)('%s')`:
  - happy path: 4 it
  - rejections: 8 it
  - `accepts a date of UTC today + 1`: 1 it
- `owner matrix`: 4 it

`transfers` and `transfer-links` duplicate `Account`, `account()`, `archive()` and the
`errorBody` shape.

1. **New support file `support/transfers-e2e.ts` (~70 lines):**
   - `export type TransferAccount = Body & { id: number }`
   - `export const errorBody = (code: string, statusCode: number, extra: Body = {})`.
     With `extra` empty, this matches the current transfers version.
   - `export function transferE2e(getApp: () => INestApplication, getRepos: () => InMemoryBankRepos)`,
     which returns
     `{ account(orgId, fields?, user?), archive(orgId, accountId), post(orgId, sourceId, payload, user?), ledger(orgId, accountId), body(destinationId, fields?), transfersPath, written() }`
2. **Split:**
   - Keep `transfers.e2e-spec.ts` for the happy path plus `accepts a date of UTC today + 1`
     (~140 lines).
   - New `transfers.rejections.e2e-spec.ts` takes the rejection tests under the same
     `describe.each(CONTEXTS)('%s')` (~150 lines).
   - New `transfers.owner-matrix.e2e-spec.ts` takes `owner matrix` (~75 lines).

**Watch out:** some tests assert a delta on `TransferCounterpartQuery.calls`. Each such
test must keep reading the "before" value inside the test itself. It must not rely on
calls made by tests that now live in another file.

## Files to Change
- `backend/src/bank/tests/support/transfers-e2e.ts`: new
- `backend/src/bank/tests/transfers.e2e-spec.ts`: reduced
- `backend/src/bank/tests/transfers.rejections.e2e-spec.ts`: new
- `backend/src/bank/tests/transfers.owner-matrix.e2e-spec.ts`: new
