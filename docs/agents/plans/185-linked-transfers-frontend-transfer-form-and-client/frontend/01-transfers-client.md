# TransfersClient

Add `frontend/assets/js/client/TransfersClient.js`, modelled on `ReconciliationsClient.js`:

- `export const TRANSFER_FIELDS = ['destination_account_id', 'amount', 'date', 'description', 'notes'];`
- `createTransfer(context, sourceAccountId, attrs)` is `async`. It returns `ApiClient.postJson(accountPath(context, sourceAccountId, '/transfers'), whitelist(normalized, TRANSFER_FIELDS))`, where `normalized` maps blank or whitespace-only `description` / `notes` to `undefined` so that they are omitted from the body. Like every `ApiClient` call, it may resolve `undefined` on an expired session.
- Default-export an object `{ createTransfer }`.

Spread it into `BankClient` (`client/BankClient.js`) next to `...ReconciliationsClient`, and add it to the class JSDoc `@description` list of spread clients.

Spec `frontend/specs/assets/js/client/TransfersClientSpec.js`, following `ReconciliationsClientSpec.js` (`fetchSequence`, `lastCall()`, `CONTEXTS` table):

- method `POST` and path `/bank/accounts/3/transfers.json` for Personal, `/orgs/5/bank/accounts/3/transfers.json` for an organization;
- the body whitelist (a `FORBIDDEN` extras object is dropped);
- empty or blank `description` / `notes` are omitted, and non-empty ones are kept;
- resolves the parsed response;
- `BankClient.createTransfer` is `TransfersClient.createTransfer`.

## Files to Change
- `frontend/assets/js/client/TransfersClient.js` — new client.
- `frontend/assets/js/client/BankClient.js` — spread `TransfersClient` and update the JSDoc.
- `frontend/specs/assets/js/client/TransfersClientSpec.js` — new spec.
