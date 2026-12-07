# Split transfer-links.e2e-spec.ts

`transfer-links.e2e-spec.ts` is 363 lines with 18 `it`.

**Header (lines 1–93):**
- types `Account`, `Pair`
- `errorBody`, `linkPath`, `transactionPath`
- closure `account`, `row`, `link`, `unlink`, `stored`, `storedAccount`, `archive`,
  `written`, `pair()`, `tick()`

**Structure:** `describe('bank transfer link routes (e2e)')` contains:
- `describe.each(CONTEXTS)('%s')`:
  - link/unlink happy path: 7 it
  - rejections: 7 it, including the `rejections` table
- `owner matrix`: 5 it

1. **New support file `support/transfer-links-e2e.ts` (~90 lines):**
   - `linkPath`, `transactionPath`, `export type TransferLinkPair`
   - `export function transferLinkE2e(getApp, getRepos)`, which returns
     `{ row, link, unlink, stored, storedAccount, written, pair, tick }`
   - It reuses `transferE2e(...).account`/`archive` and `errorBody` from
     `support/transfers-e2e.ts` (step 05).
   - Its `written()` returns transferIds, which differs from the transfers version, so it
     stays here.
2. **Split:**
   - Keep `transfer-links.e2e-spec.ts` for the link/unlink happy path (~140 lines).
   - New `transfer-links.rejections.e2e-spec.ts` takes the rejections and their table
     (~150 lines).
   - New `transfer-links.owner-matrix.e2e-spec.ts` takes `owner matrix` (~95 lines).

## Files to Change
- `backend/src/bank/tests/support/transfer-links-e2e.ts`: new
- `backend/src/bank/tests/transfer-links.e2e-spec.ts`: reduced
- `backend/src/bank/tests/transfer-links.rejections.e2e-spec.ts`: new
- `backend/src/bank/tests/transfer-links.owner-matrix.e2e-spec.ts`: new
