# Load categories and handle CATEGORY_NOT_FOUND

- New `hooks/useLedgerCategories.js`: calls
  `CategoriesClient.listCategories(context, { archived: true })` through `buildLoadEffect` /
  `runLoad` (export the effect builder for specs, as in `categories/.../categoryLoad.js`).
  Returns `{ categories, reload }`; `categories` is `null` until the first success. Failures are
  silent (no page alert) and never block the ledger; a failed refetch keeps the last list.
- Refetch with every account + ledger load: `useAccountLedger.js` exposes its `attempt` counter,
  and the categories effect depends on it and on `page` (plus its own counter for `reload`).
- `useAccountDetail.js`: use the hook, put `categories` in `state`, pass it to
  `buildDetailHandlers` and pass `reloadCategories` to `LedgerFormController`.
- `detailHandlers.js`: pass `categories` in **both** `ledgerController.submit` calls (`onSubmit`
  and `saveSentEdit`).
- `LedgerFormController.js`: `submit` takes `categories` and hands it to `validateLedgerValues`
  (the retry closure keeps it). On `classified.code === 'CATEGORY_NOT_FOUND'`, the server message
  is shown on the form with values kept (existing `validation` path for 422) and
  `reloadCategories()` is called.
- `AccountDetailHelper.jsx`: pass `state.categories` to the form and to the ledger table. Update
  the JSDoc of the state shape.

Specs: new `useLedgerCategoriesSpec.js` (success, failure), `useAccountLedgerSpec.js`,
`useAccountDetailSpec.js`, `LedgerFormControllerSpec.js` (body omitted without the list, 422
refetch), `detailHandlersSpec.js`, `AccountDetailHelperSpec.js`.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useLedgerCategories.js` — new.
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountLedger.js`
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/detailHandlers.js`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/LedgerFormController.js`
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx`
- The matching specs under `frontend/specs/assets/js/components/resources/bank/common/detail/`.
