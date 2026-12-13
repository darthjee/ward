# Rewrite relative specifiers

In each moved file, add exactly one `../` to every relative specifier: static imports (including
`import type`, and the last line of multi-line imports), `jest.mock(...)` module paths and
`jest.requireActual(...)` paths. Keep the `.js` extension (`moduleResolution: NodeNext`). Change
nothing else (no `describe`/`it`/`expect`, fixture or comment changes; bare-filename comment
cross-references stay as they are).

Mapping:

- `'../../src/…'` → `'../../../src/…'` (both `src/bank/…` and `src/core/…`)
- `'./support/…'` → `'../support/…'`
- `'./account.test-support.js'` → `'../account.test-support.js'`

Per file (line numbers as found on `issue-286` before the move):

- `reconciliation-balance.spec.ts`: src at L7 (end of a multi-line import).
- `reconciliation-bounds.e2e-spec.ts`: support at L2–L4; src at L5–L6; mocks L8–L11
  (ledger.query → in-memory-ledger.query, account-balances.query → in-memory-ledger.query,
  reconciliation.query → in-memory-reconciliation.query, provider-bills-summary.query →
  in-memory-provider-bills-summary.query).
- `reconciliation-conflicts.spec.ts`: src at L16 (multi-line end), L17.
- `reconciliation-dtos.spec.ts`: src at L8 (multi-line end), L9–L11.
- `reconciliation-eligibility.spec.ts`: src at L1.
- `reconciliation-lifecycle.e2e-spec.ts`: support at L3–L6 (L5 is a type import); mocks L8–L12
  (the four pairs above plus payment-generated.query → in-memory-payment-generated.query at L9).
- `reconciliation-response.spec.ts`: src at L1–L2.
- `reconciliation-ticks.e2e-spec.ts`: support at L2–L5 (L4 type import); mocks L7–L10 (the four
  pairs).
- `reconciliation.service.finish.spec.ts`: support at L2 (type), L3; src at L4.
- `reconciliation.service.spec.ts`: support at L3 (type), L4, L5; src at L6.
- `reconciliation.service.tick.spec.ts`: support at L2 (type), L3, L4; src at L5.
- `reconciliations.access.e2e-spec.ts`: support at L2–L6 (L4 type); src at L7; mocks L9–L12 (the
  four pairs).
- `reconciliations.controller.spec.ts`: `./account.test-support.js` at L2; src at L3, L9
  (multi-line end), L10.
- `reconciliations.e2e-spec.ts`: support at L3–L7 (L5 type); mocks L9–L12 (the four pairs).

After editing, grep `backend/tests/bank/reconciliations/` to confirm no `'./` or `'../../src/`
specifier remains, and that every `jest.mock` / `jest.requireActual` path points to
`../../../src/…` / `../support/…`.

## Files to Change
- `backend/tests/bank/reconciliations/reconciliation-balance.spec.ts` — src specifier
- `backend/tests/bank/reconciliations/reconciliation-bounds.e2e-spec.ts` — support and src imports, 4 mock lines
- `backend/tests/bank/reconciliations/reconciliation-conflicts.spec.ts` — src specifiers
- `backend/tests/bank/reconciliations/reconciliation-dtos.spec.ts` — src specifiers
- `backend/tests/bank/reconciliations/reconciliation-eligibility.spec.ts` — src specifier
- `backend/tests/bank/reconciliations/reconciliation-lifecycle.e2e-spec.ts` — support imports, 5 mock lines
- `backend/tests/bank/reconciliations/reconciliation-response.spec.ts` — src specifiers
- `backend/tests/bank/reconciliations/reconciliation-ticks.e2e-spec.ts` — support imports, 4 mock lines
- `backend/tests/bank/reconciliations/reconciliation.service.finish.spec.ts` — support and src imports
- `backend/tests/bank/reconciliations/reconciliation.service.spec.ts` — support and src imports
- `backend/tests/bank/reconciliations/reconciliation.service.tick.spec.ts` — support and src imports
- `backend/tests/bank/reconciliations/reconciliations.access.e2e-spec.ts` — support and src imports, 4 mock lines
- `backend/tests/bank/reconciliations/reconciliations.controller.spec.ts` — fixture and src imports
- `backend/tests/bank/reconciliations/reconciliations.e2e-spec.ts` — support imports, 4 mock lines
