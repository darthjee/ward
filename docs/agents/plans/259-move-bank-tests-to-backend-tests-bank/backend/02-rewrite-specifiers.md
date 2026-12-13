# Rewrite import and mock specifiers

Inside each moved file, rewrite every quoted relative specifier that climbs out of the old `tests/` folder so it goes through `src/`. This applies equally to `import ... from`, `import type`, `export ... from`, `jest.mock('…')` and `jest.requireActual('…')`. Specifiers that stay inside `tests/` don't change. Match on the **quoted specifier string**, not on the call text (see the edge case below).

Top-level files (`backend/tests/bank/*.ts`, previously at depth `src/bank/tests/`):
- `'../<file>.js'`, `'../entities/…'`, `'../dto/…'`, `'../account-types/…'` → `'../../src/bank/…'`
- `'../../core/…'` → `'../../src/core/…'`
- `'./support/…'`, `'./account.test-support.js'`, `'./bank-controllers.test-support.js'` stay the same.

Support files (`backend/tests/bank/support/*.ts`):
- `'../../<file>.js'`, `'../../entities/…'`, `'../../account-types/…'`, `'../../dto/…'` → `'../../../src/bank/…'`
- `'../../../core/…'` → `'../../../src/core/…'`
- `'./x.js'` (between support files) and `'../account.test-support.js'` stay the same.

Example: `jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'))` → `jest.mock('../../src/bank/ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'))`.

Edge cases:
- `support/in-memory-transfer-counterpart.query.ts` (around line 20) has `jest.requireActual(` with its specifier `'../../transfer-counterpart.query.js'` on the **next line**. Rewrite it to `'../../../src/bank/transfer-counterpart.query.js'`.
- `support/in-memory-reconciliation.query.ts:11` has a comment that names `jest.mock('../reconciliation.query.js', ...)` from a top-level spec's point of view. For consistency, update it to `'../../src/bank/reconciliation.query.js'`. This change is cosmetic only.
- Leave `import 'reflect-metadata';` (a package import) unchanged.

Change no test logic, only paths. Run `yarn lint_fix` (through docker-compose) only if import ordering rules complain.

## Files to Change
- `backend/tests/bank/*.ts` (144 files) — rewrite the escaping `../` and `../../core/` specifiers into `../../src/…`.
- `backend/tests/bank/support/*.ts` (47 files) — rewrite the escaping `../../` and `../../../core/` specifiers into `../../../src/…`.
