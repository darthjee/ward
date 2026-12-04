# Verify counts and checks
1. Count `it(` / `it.each(` per new file. The account files must total 92 (48 + 29 + 15) and the transaction files 68 (48 + 12 + 8). Record the old → new mapping for the PR description.
2. Grep the new and touched files for relative imports that lack `.js`.
3. Run these through docker-compose, never on the host:
   - `docker-compose run --rm ward_tests yarn coverage`
   - `docker-compose run --rm ward_tests yarn test:integration`
   - `docker-compose run --rm ward_tests yarn lint`
   - `docker-compose run --rm ward_tests yarn typecheck`
4. Confirm that coverage of `account.service.ts`, `transaction.service.ts`, `transaction.writer.ts` and `transfer-pair.writer.ts` has not dropped compared with `main`.

## Files to Change
- None (verification only)
