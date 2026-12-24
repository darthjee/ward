# Client whitelist

Add `'counterparty'` to `BankClient.js`'s `TRANSACTION_FIELDS` whitelist so the create/update
request bodies stop silently dropping it, however the form sends it.

Current (line 8):

```js
const TRANSACTION_FIELDS = ['date', 'amount', 'description', 'notes'];
```

becomes:

```js
const TRANSACTION_FIELDS = ['date', 'amount', 'description', 'notes', 'counterparty'];
```

Also update the `@param` JSDoc lines for `createTransaction` (line 144, currently `date, amount
(signed decimal string), description, notes.`) and `updateTransaction` (line 160, currently
mentions `notes: null clears the notes`) to also mention `counterparty`, including that
`counterparty: null` clears it on update, mirroring `notes`.

## Files to Change

- `frontend/assets/js/client/bank/BankClient.js` — add `'counterparty'` to `TRANSACTION_FIELDS`;
  update the `createTransaction`/`updateTransaction` JSDoc.
- `frontend/specs/assets/js/client/bank/BankClient/BankClientSpec.js` — extend `TRANSACTION_ATTRS`
  (or add a dedicated case) so `'creates a transaction with whitelisted fields'` and
  `'updates a transaction, keeping notes: null'`-style tests also cover `counterparty` surviving
  the whitelist on both create and update.
