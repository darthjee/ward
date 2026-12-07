# Split transfer-link.writer.spec.ts

`transfer-link.writer.spec.ts` is 435 lines with 19 `it`.

**Setup:**
- `setup()` (lines 20–72):
  - seeds Checking −5.00 and Savings +5.00, unlinked;
  - uses a lock-recording manager;
  - returns `{ ...context, checking, savings, out, into, locks, writer, stored, account, snapshot, generate, link }`.
- `type Setup` and `responseOf` follow.

**Structure:**
- `TransferLinkWriter.link`:
  - happy path: 5 it
  - rejections: 7 it, with a 21-row `cases` table
- `TransferLinkWriter.unlink`: 7 it, with a local `linked()` and a 7-row `cases` table

1. **New support file `support/build-transfer-link.ts` (~85 lines, with JSDoc):**
   - `export async function buildTransferLink()`: the current `setup()`, moved unchanged
   - `export type TransferLinkSetup`
   - `export async function responseOf(promise: Promise<unknown>): Promise<Record<string, unknown>>`
   - Leave its lock-recording manager separate from the one in `build-transfer-pair.ts`.
     The log formats differ (`Entity:id:mode` for every lock vs `Entity:id` for
     pessimistic_write only), and merging them would mean a non-additive edit.
2. **Split:**
   - Keep `transfer-link.writer.spec.ts` for `TransferLinkWriter.link`, both happy path and
     rejections (~220 lines).
   - New `transfer-link.writer.unlink.spec.ts` takes `TransferLinkWriter.unlink`, with
     `linked()` kept local (~155 lines).
   - If the link file still exceeds 300 lines, also move the link rejections into
     `transfer-link.writer.link-rejections.spec.ts`.

## Files to Change
- `backend/src/bank/tests/support/build-transfer-link.ts`: new
- `backend/src/bank/tests/transfer-link.writer.spec.ts`: reduced to link
- `backend/src/bank/tests/transfer-link.writer.unlink.spec.ts`: new
- `backend/src/bank/tests/transfer-link.writer.link-rejections.spec.ts`: new, only if needed
