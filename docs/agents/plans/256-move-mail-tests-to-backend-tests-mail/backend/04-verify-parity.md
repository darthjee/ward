# Verify parity

Make sure the move changed nothing observable. Run everything through docker-compose (never
`yarn` on the host). If `jest` is missing in the container, run
`docker-compose run --rm ward_tests yarn install` first.

1. **Baseline, before step 01** (or on `main`): run
   `docker-compose run --rm ward_tests yarn test` and `yarn coverage`, and record the suite and
   test counts and the coverage percentages. `yarn test src/mail` should report the mail suites.
2. **After the move:**
   - `yarn test`: same suite and test totals as the baseline. `yarn test tests/mail` reports the
     same mail suite and test counts as the baseline `src/mail` run.
   - `yarn test:integration`: same counts as the baseline (needs `ward_mysql_test`).
   - `yarn coverage`: percentages are unchanged, and no `tests/` path appears in the report.
   - `yarn lint` and `yarn typecheck`: both pass, and they cover `backend/tests/mail/**`.
   - `yarn build`: still emits `dist/main.js` and `dist/mail/templates/**`, and there are no
     `*.spec.*` or `tests/` files under `dist/`.
   - `backend/src/mail/tests/` no longer exists.

## Files to Change
- None (verification only)
