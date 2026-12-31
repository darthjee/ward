# Card client calls

Add `listCreditCards`, `createCreditCard` and `updateCreditCard`.

- `TypedAccountsClient`: a `CREDIT_CARD_FIELDS` whitelist (`closing_day`, `due_day`,
  `bills_from`, `show_in_calendar`, `paying_account_id`); `createCreditCard` and
  `updateCreditCard` through `createTyped` / `updateTyped` with key and type `credit_card`.
- `BankClient`: `listCreditCards(context, { archived })` as `listDebts` does; update the JSDoc
  type lists.
- Specs: whitelisting (owner fields, `type` on PATCH and `paying_account` dropped), `null` kept,
  Personal and organization paths, existing typed calls unchanged.

## Files to Change

- `frontend/assets/js/client/bank/TypedAccountsClient.js`
- `frontend/assets/js/client/bank/BankClient.js`
- `frontend/assets/js/client/bank/accountBodies.js` (JSDoc only)
- `frontend/specs/assets/js/client/bank/TypedAccountsClientSpec.js`
- `frontend/specs/assets/js/client/bank/BankClient/BankClientCreditCardsSpec.js` (new)
