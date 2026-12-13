# Verify parity

Prove the move against the issue's acceptance criteria. Run every command through `docker-compose run` against the backend service.

1. **No leftover escaping specifiers.** Grep `backend/tests/bank` for quoted specifiers that start with `'../` and do not continue into `src/` or stay inside `tests/`. Use the patterns below; they must return nothing:
   - Top level: `'\.\./(?!\.\./src/)` (allowed: `'../../src/…'`)
   - Support: `'\.\./\.\./(?!\.\./src/)` (allowed: `'../../../src/…'` and `'../account.test-support.js'`)

   This catches missed `jest.mock` paths, which would otherwise fall back to the real module silently.
2. `yarn test` and `yarn test:integration` report the same suite and test totals as the Step 01 baseline (bank contributes 143 unit/e2e suites: 86 + 56 + 1 in support).
3. `yarn coverage`: the per-file percentages for `src/bank/**` production files match the baseline. No `tests/` path appears in the report. The old `src/bank/tests/**` helper rows disappear, which is expected (see Notes in [backend.md](../backend.md)).
4. `yarn lint` and `yarn typecheck` pass. Confirm they now cover `tests/bank/**`, for example by checking that an intentional error there would be reported, or from the ESLint file list.
5. `yarn build` still emits `dist/main.js`, and `dist/` contains no `tests/` or spec files.
6. `backend/src/bank/tests/` does not exist.

## Files to Change
- None (verification only). Fix any file in `backend/tests/bank/**` that the checks flag.
