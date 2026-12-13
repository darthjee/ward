# Rewrite relative specifiers

In each moved file, add exactly one `../` to every relative specifier: static imports (including
`import type`, and the last line of multi-line imports), `jest.mock(...)` module paths and
`jest.requireActual(...)` paths. Keep the `.js` extension (`moduleResolution: NodeNext`). Change
nothing else (no `describe`/`it`/`expect`, fixture or comment changes).

Mapping:

- `'../../src/…'` → `'../../../src/…'` (both `src/bank/…` and `src/core/…`)
- `'./support/…'` → `'../support/…'`
- `'./account.test-support.js'` → `'../account.test-support.js'`

Per file (line numbers as found on `issue-282` before the move):

- `provider-bill-dtos.spec.ts`: lines 2–6, 12, 13 (`../../src/…`).
- `provider-bill.resolver.spec.ts`: line 2 (`./account.test-support.js`), line 3
  (`./support/in-memory-bank-repos.js`), lines 4–5 (`../../src/…`).
- `provider-bill.schedule.spec.ts`: lines 1–4 (`../../src/…`).
- `provider-bills-summary.query.spec.ts`: line 1 (`../../src/…`).
- `provider-bills.e2e-spec.ts`: lines 2–6 (`./support/…`), lines 8–10 (`jest.mock` +
  `jest.requireActual`: ledger.query → in-memory-ledger.query, account-balances.query →
  in-memory-ledger.query, provider-bills-summary.query → in-memory-provider-bills-summary.query).
- `provider-bills.not-found.e2e-spec.ts`: line 2 and lines 13–16 (`./support/…`), lines 18–20
  (the same three mock pairs).
- `provider-bills.update.e2e-spec.ts`: lines 2–5 (`./support/…`), lines 7–9 (the same three mock
  pairs).

After editing, grep the folder to confirm no `'./` or `'../../src/` specifier remains, and that
every `jest.mock` / `jest.requireActual` path points to `../../../src/bank/…` / `../support/…`.

## Files to Change
- `backend/tests/bank/provider-bills/provider-bill-dtos.spec.ts` — `../../src/` → `../../../src/`
- `backend/tests/bank/provider-bills/provider-bill.resolver.spec.ts` — fixture, support and src specifiers
- `backend/tests/bank/provider-bills/provider-bill.schedule.spec.ts` — `../../src/` → `../../../src/`
- `backend/tests/bank/provider-bills/provider-bills-summary.query.spec.ts` — `../../src/` → `../../../src/`
- `backend/tests/bank/provider-bills/provider-bills.e2e-spec.ts` — support imports and 3 mock lines
- `backend/tests/bank/provider-bills/provider-bills.not-found.e2e-spec.ts` — support imports and 3 mock lines
- `backend/tests/bank/provider-bills/provider-bills.update.e2e-spec.ts` — support imports and 3 mock lines
