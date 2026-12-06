# Verify counts, lint, typecheck and coverage

Run everything through docker-compose, never on the host.

1. **Test count.** Re-run the baseline jest JSON command from step 01 over all the new and remaining spec files. The total must be **851**, and each family must match its baseline:

   | Family | Tests |
   |---|---|
   | provider-expense | 168 |
   | investment | 183 |
   | debt | 166 |
   | accountant | 96 |
   | accounts | 98 |
   | org-roles | 140 |

   If a count differs, fix it. Don't explain it away: no production class was split.
2. **Line limits.** Every touched or new file in `backend/src/bank/tests/` and `backend/src/bank/tests/support/` must be at most 300 lines:

   ```
   wc -l backend/src/bank/tests/{provider-expense-accounts,investment-accounts,debt-accounts,accountant,accounts,org-roles}*.e2e-spec.ts backend/src/bank/tests/support/{account-type-scenarios,account-type-validation,*.fixtures}.ts
   ```
3. **Lint.** `docker-compose run --rm ward_tests yarn lint` must pass with no new `max-lines` warnings on support files, and with correct `import/order` and jsdoc.
4. **Typecheck.** `docker-compose run --rm ward_tests yarn typecheck` must pass.
5. **Full suite and coverage.** `docker-compose run --rm ward_tests yarn coverage` must pass. Coverage must not drop, and the new support files must be fully covered, with no unused option branches.
6. **Titles.** In the PR description, list the test titles that changed. Only provider's name-uniqueness title is expected to change, plus the list title if `listTitle` wasn't used.

## Files to Change

- None. This step only verifies.
