# Rewrite relative specifiers
In every moved file, add exactly one `../` to every relative specifier, keeping the explicit `.js` extension (`moduleResolution: NodeNext`):

- `'../../src/...'` → `'../../../src/...'` (both `src/bank/…` and `src/core/…`)
- `'./support/...'` → `'../support/...'`
- `'./account.test-support.js'` → `'../account.test-support.js'`

This applies to `import` lines (including `import type` and multi-line imports) and to **both** arguments of every `jest.mock('../../src/bank/<x>.query.js', () => jest.requireActual('./support/in-memory-<y>.query.js'))`. Change nothing else. Commit separately (e.g. `test(backend): Rewrite relative specifiers in moved bill specs (issue #281)`).

Per-file targets (from exploration):
- `bill-conflicts.spec.ts` — src only (`bank/bill-conflicts`, `core/http/error-codes`).
- `bill-history.spec.ts` — `./account.test-support.js` + 5 src imports.
- `bill-payment.writer.spec.ts` — `./account.test-support.js`, `./support/bill-payment-writer.fake-database.js`, 4 src imports (one `import type`).
- `bill-payment.writer.undo-locks.spec.ts` — `./support/bill-payment-writer.fake-database.js`, `./support/in-memory-where.js`, 3 src imports.
- `bill-payment-transfers.e2e-spec.ts` — support imports + 7 `jest.mock`s.
- `bill-payment-undo-locks.e2e-spec.ts` — support imports + 5 `jest.mock`s.
- `bill-payments.history.e2e-spec.ts`, `bill-payments.pay-races.e2e-spec.ts` — support imports + 6 `jest.mock`s.
- `bill-payments.pay.e2e-spec.ts` — support imports, 2 src imports (`bank/ledger-date`, `bank/occurrence-generator`), 6 `jest.mock`s.
- `bill-payments.per-bill.e2e-spec.ts`, `bill-payments.undo.e2e-spec.ts` — support imports + 7 `jest.mock`s.
- `bills.crud.e2e-spec.ts`, `bills.races.e2e-spec.ts`, `bills.update.e2e-spec.ts` — support imports + 3 `jest.mock`s.
- `bills.not-found.e2e-spec.ts` — support imports, 1 src import (`bank/entities/bill-payment.entity`), 3 `jest.mock`s.

After this commit, grep the folder to confirm no `'./` or `'../../src/` specifier remains, and review every changed `jest.mock` line.

## Files to Change
- `backend/tests/bank/bills/*.spec.ts`, `backend/tests/bank/bills/*.e2e-spec.ts` (all 15 moved files) — relative specifier and `jest.mock` / `jest.requireActual` path rewrite only.
