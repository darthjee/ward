# Error codes and transfer conflict factories

Add the two new stable codes and the factories the pair path throws. Follow the
`reconciliation-conflicts.ts` precedent: each factory returns a Nest exception carrying
`{ code, message }` with fixed text that never echoes input.

- `ErrorCodes.TRANSFER_DIRECTION_FIXED = 'TRANSFER_DIRECTION_FIXED'`. Put it next to
  `TRANSFER_SAME_ACCOUNT`.
- `ErrorCodes.TRANSFER_COUNTERPART_CLEARED = 'TRANSFER_COUNTERPART_CLEARED'`.
- New `backend/src/bank/transfer-conflicts.ts`:
  - `transferDirectionFixed()` returns
    `new BadRequestException({ code: TRANSFER_DIRECTION_FIXED, message: "A transfer's direction cannot be changed." })`.
  - `transferCounterpartCleared()` returns
    `new ConflictException({ code: TRANSFER_COUNTERPART_CLEARED, message: 'The other side of this transfer is cleared — undo its statement first.' })`.
  - `transferZeroAmount()` returns
    `new BadRequestException({ code: VALIDATION_FAILED, message: 'amount of a transfer must not be zero' })`.
    The code is explicit because a string message alone maps to `BAD_REQUEST`. See the
    precedent in `transfer-body.ts:28`.
- Unit spec asserting status, code and exact message for each factory. Model it on
  `tests/reconciliation-conflicts.spec.ts`. Also assert that the filtered response body has the
  expected `code`.

## Files to Change

- `backend/src/core/error-codes.ts` — add the two codes.
- `backend/src/bank/transfer-conflicts.ts` — new; the three factories.
- `backend/src/bank/tests/transfer-conflicts.spec.ts` — new; unit spec.
