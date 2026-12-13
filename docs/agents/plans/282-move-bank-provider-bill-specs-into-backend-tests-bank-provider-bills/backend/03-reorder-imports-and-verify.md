# Reorder imports and verify

`import/order` (see `backend/eslint.config.mjs`) sorts parent and sibling imports alphabetically
in one group, so the former `./` imports (now `../account.test-support.js` / `../support/…`) must
move after the `../../../src/…` imports. This affects 4 files. Run
`docker-compose run ward_tests yarn lint_fix` (or reorder by hand), then check that it only moved
import lines and did not touch anything else. #279's
`tests/bank/accounts/paying-account.resolver.spec.ts` shows the expected order.

Then verify everything from the acceptance criteria:

- `docker-compose run ward_tests yarn coverage`: same number of suites and tests as before the
  move; coverage percentages unchanged.
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build`, and `dist/` has no test files.
- `git diff -M --stat main` shows only the 7 renames; hunks touch only `import` / `jest.mock` /
  `jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/provider-bills/provider-bill.resolver.spec.ts` — import reorder
- `backend/tests/bank/provider-bills/provider-bills.e2e-spec.ts` — import reorder
- `backend/tests/bank/provider-bills/provider-bills.not-found.e2e-spec.ts` — import reorder
- `backend/tests/bank/provider-bills/provider-bills.update.e2e-spec.ts` — import reorder
