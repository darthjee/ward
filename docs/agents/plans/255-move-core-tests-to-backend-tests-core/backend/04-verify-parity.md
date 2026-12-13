# Verify parity

Before making any change (on the branch base), record the following baseline:
- the suite and test counts from `yarn test` and `yarn test:integration`
- the `yarn coverage` summary and the per-file list

After the move, re-run everything below and compare. Run all commands through `docker-compose run --rm ward_tests ...` from the repo root.

Acceptance:
- **Test counts:** `yarn test` and `yarn test:integration` report the same number of suites and tests.
- **Coverage:**
  - Every `src/` file keeps its percentage.
  - No `tests/` file appears in the report.
  - The only expected difference is the two former `src/core/tests/support/*` helpers dropping out.
- **Lint and typecheck:** `yarn lint` and `yarn typecheck` pass, and both cover `tests/core/`.
- **Build:** `yarn build` still emits `dist/main.js`, and `dist/` contains no spec or test-support files.
- **Coverage specs:** both coverage specs still find every controller in `KNOWN_CONTROLLERS`.
- **Old folder gone:** `backend/src/core/tests/` no longer exists.

## Files to Change
- None. This step is verification only.
