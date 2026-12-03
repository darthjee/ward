# Delete-both confirmation
Keep the single `'transaction'` confirmation kind. Change `transactionBody` in `C/detail/helpers/AccountDetailHelper.jsx` so that it takes `(transaction, accountName)` and branches on `isLinked(transaction)`:
- **Linked row**: "Delete the transfer “<description>”? This deletes both sides of the transfer (<accountName> and <counterpart name>). This cannot be undone."
- **Unlinked row**: the current text, unchanged.
- In both cases, append ` ${SENT_WARNING}` when `sent_to_accountant_at` is set.

Thread the account name through the confirmation. In `C/detail/controllers/detailHandlers.js`, `onDeleteTransaction` should set `{ kind: 'transaction', transaction, accountName }`. Get the account name either by adding it to the handler deps, or by having `renderConfirm` fall back to `state.data.account.name`. Pick whichever keeps the change smallest. Then `CONFIRM_KINDS.get('transaction').body` uses `confirmation.accountName`.

Watch the 300-line limit of `AccountDetailHelper.jsx`, which is at 269 lines today. If needed, move `transactionBody` and `SENT_WARNING` into a small module, for example `C/detail/helpers/confirmationBodies.js`, and re-export `SENT_WARNING` so that existing imports keep working.

Specs:
- `AccountDetailHelperSpec` "confirmation kinds": the linked body text, the linked body with `SENT_WARNING`, and the unlinked body unchanged.
- `detailHandlersSpec`: the confirmation carries `accountName`.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx` — branch `transactionBody` and use `confirmation.accountName`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/detailHandlers.js` — add `accountName` to the confirmation
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelperSpec.js` — new cases
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/detailHandlersSpec.js` — new case
