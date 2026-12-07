# Verify counts, lint and coverage

Confirm the acceptance criteria and record the evidence for the PR.

1. Line counts: `wc -l` every touched/new file under `backend/src/bank/tests/` (specs and
   support files) — each must be ≤ 300.
2. Test counts: run
   `docker-compose run --rm -T --no-deps ward_tests yarn jest src/bank/tests/account.service.regular src/bank/tests/account.service.debt src/bank/tests/account.service.provider-expense src/bank/tests/debt-account.handler src/bank/tests/rate src/bank/tests/account-dtos`
   (adjust patterns as needed) and confirm the total is **266** (baseline: 53 + 35 + 42 + 136),
   all passing. Optionally compare `--verbose` test names before/after to confirm one-to-one
   title matching.
3. Lint and types: `docker-compose run --rm ward_tests yarn lint` and
   `docker-compose run --rm ward_tests yarn typecheck` — fix any `import/order` errors.
4. Full suite and coverage: `docker-compose run --rm ward_tests yarn coverage`; coverage must
   not decrease (no production code changed, so it should be identical).
5. Put the before/after totals (266 → 266) and the per-file line counts in the PR description.

## Files to Change
- None (verification only; fix-ups go back into the files from steps 01-04)
