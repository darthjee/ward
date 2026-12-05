# Verify
1. Before starting step 01, record the Jest summary (suites/tests counts) from `docker-compose run ward_tests yarn coverage` and `docker-compose run --rm ward_tests yarn test:integration`. After the change, confirm both counts are identical and green.
2. Run `docker-compose run ward_tests yarn lint` and `docker-compose run ward_tests yarn typecheck`. Both must pass, with no import-order, unused-import or duplicate-identifier errors.
3. Grep check: across `backend/src/`, each name must have exactly one declaration, and all of them must be in `support/bank-e2e.ts`:
   `grep -rnE "(type Body =|const (CONTEXTS|uniqueName|ACCOUNT_NOT_FOUND|CURRENCY_MISMATCH)\b)" backend/src/`
4. Confirm no re-export remains:
   `grep -rnE "export (type )?\{[^}]*(Body|CONTEXTS|uniqueName|ACCOUNT_NOT_FOUND|CURRENCY_MISMATCH)" backend/src/` returns nothing.
5. Confirm `support/bank-e2e.ts` imports only from `./build-bank-test-app.js`.

## Files to Change
- None. This step is verification only.
