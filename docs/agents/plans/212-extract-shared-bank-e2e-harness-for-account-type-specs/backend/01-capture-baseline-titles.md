# Capture baseline test titles
Before touching any file, record the full list of test titles for the three specs so parity
can be proven afterwards. Run, inside the container:

```bash
docker-compose run --rm ward_tests yarn jest --verbose \
  src/bank/tests/provider-expense-accounts.e2e-spec.ts \
  src/bank/tests/investment-accounts.e2e-spec.ts \
  src/bank/tests/debt-accounts.e2e-spec.ts
```

(or `--json --outputFile=...` and extract `assertionResults[].fullName`). Save the sorted
full-name list per file to a scratch location (not committed). Expected counts in the shared
blocks: provider-expense `uniform 404` 66 + `caching` 2; investment 66 + 2 + logging 1;
debt 57 + 2 + logging 1. Note the total per file for the PR description.

## Files to Change
- None (read-only baseline).
