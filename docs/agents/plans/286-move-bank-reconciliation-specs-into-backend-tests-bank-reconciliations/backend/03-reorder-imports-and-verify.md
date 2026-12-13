# Reorder imports and verify

`import/order` (see `backend/eslint.config.mjs`) sorts parent and sibling imports alphabetically
in one group, so the former `./` imports (now `../account.test-support.js` / `../support/…`) must
move after the `../../../src/…` imports. This affects 6 files (the other 8 have only src or only
support imports). Run `docker-compose run ward_tests yarn lint_fix` (or reorder by hand), then
check that it only moved import lines and did not touch anything else. #282's
`tests/bank/provider-bills/provider-bill.resolver.spec.ts` shows the expected order (external,
then `../../../src/…`, then `../account.test-support.js`, then `../support/…`). `jest.mock`
lines are not imports and keep their position. Commit this separately from step 02.

Then verify everything from the acceptance criteria:

- `docker-compose run ward_tests yarn coverage`: same number of suites and tests as before the
  move; coverage percentages unchanged.
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build`, and `dist/` has no test files.
- `git diff -M --stat main` shows only the 14 renames; hunks touch only `import` / `jest.mock` /
  `jest.requireActual` lines.

## Files to Change
- `backend/tests/bank/reconciliations/reconciliation-bounds.e2e-spec.ts` — support imports after src
- `backend/tests/bank/reconciliations/reconciliation.service.finish.spec.ts` — support imports after src
- `backend/tests/bank/reconciliations/reconciliation.service.spec.ts` — support imports after src
- `backend/tests/bank/reconciliations/reconciliation.service.tick.spec.ts` — support imports after src
- `backend/tests/bank/reconciliations/reconciliations.access.e2e-spec.ts` — support imports after src
- `backend/tests/bank/reconciliations/reconciliations.controller.spec.ts` — fixture import after src
