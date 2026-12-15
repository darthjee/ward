# Verify against the baseline

1. Run `yarn typecheck`, `yarn lint`, `yarn build`, `yarn coverage` and `yarn test:integration`.
2. Compare with the baseline from step 01:
   - unit/e2e: same test count, suite count **exactly one higher** (`account-conflicts.spec.ts`);
   - integration: same suite and test counts;
   - coverage percentages not lower.
3. Confirm `tests/bank/bank-lazy-loading.e2e-spec.ts` passes, and that the diff adds no value import of a service, writer or query to a controller, `bank-module.loader.ts` or `bank-routes.module.ts`.
4. Confirm the end state:
   - `backend/src/bank/dto/` holds only `field-validators.ts`;
   - `account-fields.ts` is the only `account*.ts` at the Bank root, and `accounts.controller.ts` and `paying-account.resolver.ts` are gone from it;
   - no import, `jest.mock` string or doc points at an old path.
5. Check with `git diff -M --stat origin/main` that every moved file shows as a rename, and that only import lines changed inside it.
6. Record the before and after counts and coverage in the PR.

## Files to Change

None: this step only checks the result.
