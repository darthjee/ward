# Verify parity and CI checks
1. Re-run `docker-compose run --rm ward_tests yarn test:integration --verbose`.
   - Collect the titles from the three new `bank-schema.*.integration-spec.ts` files.
   - Strip the top-level `describe` segment and sort.
   - Diff against the baseline from step 01. The lists must match exactly, and the count must be 69 before and 69 after.
2. Confirm the full integration suite is green, including `migrations-registry` and `migrations-round-trip`.
3. Run these and fix any issues:
   - `docker-compose run --rm ward_tests yarn lint` (import order, unused imports, JSDoc on `bank-seed.ts` and `indexColumns`)
   - `docker-compose run --rm ward_tests yarn typecheck`
   - `docker-compose run --rm ward_tests yarn coverage`
4. Note in the PR description: "69 tests before, 69 after", the three new file names, and the shared-helper moves.

Make no production source changes. Every change must be under `src/database/tests/`.

## Files to Change
- none beyond fixes surfaced by the checks
