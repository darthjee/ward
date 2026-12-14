# Fix test imports and jest.mock paths

No spec moves, because every spec of the moved files already sits in `tests/bank/accountant/`. Only the paths change: `src/bank/accountant*` → `src/bank/accountant/accountant*` and `src/bank/dto/{accountant-charges-query,mark-charges}.dto.js` → `src/bank/accountant/dto/…`.

Import lines:

- `tests/bank/accountant/accountant.controller.spec.ts` (lines 3, 4)
- `tests/bank/accountant/accountant-charges.query.spec.ts` (line 2)
- `tests/bank/accountant/accountant-dtos.spec.ts` (lines 6, 7)
- `tests/bank/accountant/accountant.service.spec.ts` (lines 2, 3, 4)
- `tests/bank/bank-module.loader.spec.ts` (line 2)
- `tests/bank/support/in-memory-accountant-charges.query.ts` (line 4). While here, you may also fix its stale comment on line 13 (`accountant.integration-spec.ts` → `accountant-charges.integration-spec.ts`).
- `tests/database/integration/accountant-charges.integration-spec.ts` (line 4)

`jest.mock('…/src/bank/accountant-charges.query.js', …)` string paths. These must change to `…/src/bank/accountant/accountant-charges.query.js`. A stale path silently disables the mock.

- `tests/bank/org-roles.e2e-spec.ts:14`
- `tests/bank/accountant/accountant.mark.e2e-spec.ts:12`
- `tests/bank/accountant/accountant.preview.e2e-spec.ts:12`
- `tests/bank/accountant/accountant.transactions.e2e-spec.ts:11`
- `tests/bank/bills/bill-payment-transfers.e2e-spec.ts:13`
- `tests/bank/bills/bill-payment-undo-locks.e2e-spec.ts:10`
- `tests/bank/bills/bill-payments.history.e2e-spec.ts:40`
- `tests/bank/bills/bill-payments.pay-races.e2e-spec.ts:11`
- `tests/bank/bills/bill-payments.pay.e2e-spec.ts:34`
- `tests/bank/bills/bill-payments.per-bill.e2e-spec.ts:33`
- `tests/bank/bills/bill-payments.undo.e2e-spec.ts:25`

Finish with a grep over `backend/src` and `backend/tests` for `bank/accountant\.`, `bank/accountant-charges`, `dto/accountant-charges-query.dto` and `dto/mark-charges.dto` without the new `accountant/` segment. The result must be empty.

## Files to Change
- The 7 import-line files and 11 `jest.mock` files listed above: path updates only
