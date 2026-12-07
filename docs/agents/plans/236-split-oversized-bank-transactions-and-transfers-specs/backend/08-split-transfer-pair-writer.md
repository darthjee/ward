# Split transfer-pair.writer.spec.ts

`transfer-pair.writer.spec.ts` is 484 lines with 25 `it`.

**Local helpers (lines 10–42):** `SideName`, `OTHER`, `edit`, `snapshot`, `codeOf`,
`reconcile`, `archive`, `generate`.

**Structure:**
- `TransferPairWriter.update`:
  - mirrored amount: 3 it
  - single-side fields: 2 it
  - lock matrix: 8 it
  - roles and check order: 3 it
  - missing or changed parts: 5 it
  - lock order: 3 it
- `TransferPairWriter.delete`: 13 it
  - includes the nested `bill-payment guard under the locks`
  - has local `remove` and `expectUntouched`

1. **New support file `support/transfer-pair.helpers.ts` (~75 lines, with JSDoc):**
   - Move the local helpers into it as exports:
     - `SideName`, `OTHER`
     - `edit(pair, side, fields)`, `snapshot(pair)`
     - `codeOf(promise)`, `reconcile(pair, side, finished)`
     - `archive(pair, accountId)`, `generate(pair)`
   - This sits next to `build-transfer-pair.ts`, which stays unchanged.
2. **Split:**
   - Keep `transfer-pair.writer.spec.ts` for the update blocks mirrored amount,
     single-side fields, lock matrix and roles/check order (~185 lines).
   - New `transfer-pair.writer.update-concurrency.spec.ts` takes the update blocks missing
     or changed parts and lock order, under `describe('TransferPairWriter.update')`
     (~115 lines).
   - New `transfer-pair.writer.delete.spec.ts` takes `TransferPairWriter.delete`, with its
     local `remove`/`expectUntouched` (~185 lines).

## Files to Change
- `backend/src/bank/tests/support/transfer-pair.helpers.ts`: new
- `backend/src/bank/tests/transfer-pair.writer.spec.ts`: reduced
- `backend/src/bank/tests/transfer-pair.writer.update-concurrency.spec.ts`: new
- `backend/src/bank/tests/transfer-pair.writer.delete.spec.ts`: new
