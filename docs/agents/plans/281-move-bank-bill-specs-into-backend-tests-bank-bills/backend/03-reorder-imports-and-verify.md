# Reorder imports for import/order and verify
ESLint `import/order` puts `parent` and `sibling` in one alphabetized group, so after the move the former sibling imports (`../support/…`, `../account.test-support.js`) must sort after `../../../src/…`. Run `docker-compose run --rm ward_tests yarn lint_fix`, then check by hand that only import lines moved (no other edits). Commit separately (e.g. `test(backend): Reorder imports in moved bill specs for import/order (issue #281)`).

Expected reordering (5 files):
- `bill-history.spec.ts` — `../account.test-support.js` moves after the 5 src imports.
- `bill-payment.writer.spec.ts` — `../account.test-support.js` and `../support/bill-payment-writer.fake-database.js` move after the 4 src imports (`@nestjs/common` and `typeorm` stay on top).
- `bill-payment.writer.undo-locks.spec.ts` — the two `../support/*` imports move after the 3 src imports.
- `bill-payments.pay.e2e-spec.ts` — the 2 `../../../src/bank/*` imports move above all `../support/*` imports (including the multi-line ones).
- `bills.not-found.e2e-spec.ts` — the `../../../src/bank/entities/bill-payment.entity.js` import moves above the `../support/*` imports.

The other 10 files need no reordering. If `lint_fix` touches anything other than import order, revert that part.

Then verify, comparing against the baseline recorded in step 01:
- `docker-compose run --rm ward_tests yarn coverage` — same number of suites and tests, same coverage percentages.
- `docker-compose run --rm ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build` — `dist/` contains no test files.
- `git diff -M --stat main...HEAD -- backend/` shows only renames; hunks touch only `import` / `jest.mock` / `jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/bills/bill-history.spec.ts` — import reorder.
- `backend/tests/bank/bills/bill-payment.writer.spec.ts` — import reorder.
- `backend/tests/bank/bills/bill-payment.writer.undo-locks.spec.ts` — import reorder.
- `backend/tests/bank/bills/bill-payments.pay.e2e-spec.ts` — import reorder.
- `backend/tests/bank/bills/bills.not-found.e2e-spec.ts` — import reorder.
