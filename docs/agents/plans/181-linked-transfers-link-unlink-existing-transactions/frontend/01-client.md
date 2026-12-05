# Client calls and ApiError extras

- Extend #185's `TransfersClient` (already spread into `BankClient`):
  - `linkTransfer(context, accountId, transactionId, counterpartTransactionId)` →
    `ApiClient.postJson(accountPath(context, accountId, \`/transactions/${transactionId}/transfer\`), { counterpart_transaction_id })`.
  - `unlinkTransfer(context, accountId, transactionId)` → `ApiClient.deleteJson(...)` same path.
- `ApiError` / `buildApiError`: keep optional `reason` and `side` from `error` (undefined when absent);
  existing constructor callers unchanged.
- Specs: Personal and organization (`/orgs/5`) paths, body, 204 handling; ApiError extras present/absent.

## Files to Change
- `frontend/assets/js/client/TransfersClient.js` — extend
- `frontend/assets/js/client/ApiError.js`, `frontend/assets/js/client/ApiClient.js` — `reason` / `side`
- `frontend/specs/assets/js/client/TransfersClientSpec.js`, `BankClientSpec.js`, `ApiClientSpec.js` — specs
