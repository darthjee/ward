# Fix test imports and mock paths

In the 53 files of `backend/tests/` that name a moved file:

- `src/bank/reconciliation…` and `src/bank/reconciliations.controller.js` become
  `src/bank/reconciliations/…`.
- `src/bank/dto/reconciliation.dto.js` becomes `src/bank/reconciliations/dto/reconciliation.dto.js`.

Keep the `../` prefixes, since no test file moves. In the 36 `jest.mock` calls, change only the first
argument; the `in-memory-reconciliation.query.js` path in `jest.requireActual` stays.

List the files before editing, and expect no output from the same command afterwards:

```bash
grep -rnE "src/bank/(dto/)?reconciliation(s\.controller)?[a-z.-]*\.js" backend/tests
```

Fix import order with the container's `eslint --fix` where lint reports it. Change no assertions, test
names or helpers.

## Files to Change
- `backend/tests/bank/{bank-module.loader.spec,bank-lazy-loading.e2e-spec,org-roles.e2e-spec}.ts` — import or mock path
- `backend/tests/bank/{accountant,accounts,bills,reconciliations,transactions,transfer-links,transfers}/` — import and mock paths (3, 6, 7, 11, 5, 3 and 5 files)
- `backend/tests/bank/support/{build-reconciliation-services,in-memory-ledger.query,reconciliation-service.helpers}.ts` — import paths
- `backend/tests/bank/support/in-memory-reconciliation.query.ts` — import path, and the mock path quoted in its comment
- `backend/tests/database/integration/{bill-payments.writes,reconciliation.balances,reconciliation.query,transfer-links,transfer-pair}.integration-spec.ts` — import paths
- `backend/tests/database/integration/support/bill-payments-setup.ts` — import path
