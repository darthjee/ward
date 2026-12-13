# Verify resolution and run checks
Check that the rewrite did what it should, then run the full CI-equivalent suite.

1. Grep `backend/tests/bank/accounts/`:
   - No `'./` specifier remains.
   - Every relative specifier starts with either `'../../../src/` or `'../`, where `'../` points to
     `support/` or a root fixture.
2. For each of the 29 `jest.mock(` lines:
   - Resolve the mocked path from `tests/bank/accounts/` and confirm it is an existing file under
     `src/bank/` (with `.js` → `.ts`).
   - Resolve the `jest.requireActual(` path and confirm it exists under `tests/bank/support/`.
   - A path that resolves to a *different* existing file silently swaps the mock, so review each
     changed mock line by eye.
3. Run `git diff -M --stat main...HEAD`. It should show only the 20 renames, with hunks limited to
   `import`, `} from`, `jest.mock` and `jest.requireActual` lines.
4. Run the checks:
   - `docker-compose run --rm ward_tests yarn coverage`: suite and test counts must equal the counts
     recorded on `main`, and coverage percentages must be unchanged.
   - `docker-compose run --rm ward_tests yarn lint`
   - `docker-compose run --rm --no-deps ward_tests yarn typecheck`
   - `docker-compose run --rm --no-deps ward_tests yarn build`: confirm that `dist/` contains no
     test files.

If any rule from the issue proves wrong in practice, record it in the PR description and comment
on #277, for example an import shape the sed does not cover or a mock needing more than a path
change.

## Files to Change
- None: this step only verifies the result. Fix any mis-rewritten line in
  `backend/tests/bank/accounts/*.ts` if verification finds one.
