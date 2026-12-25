# Add the categories API client

Add a standalone `CategoriesClient`, following `CalendarClient.js`'s shape (a standalone object
in its own file, not merged into `BankClient`), and extend the transaction body whitelist with
`category_id`.

- `frontend/assets/js/client/bank/CategoriesClient.js` (new): `listCategories(context,
  { archived = false } = {})` → `ApiClient.getJson(contextPath(context,
  '/bank/categories.json?archived=...'))`; `createCategory(context, attrs)` /
  `updateCategory(context, id, attrs)` → `ApiClient.postJson` / `patchJson` with `attrs`
  whitelisted through `whitelist()` (from `frontend/assets/js/client/bank/accountBodies.js`,
  a generic helper, not account-specific) against a local `CATEGORY_FIELDS = ['name', 'kind']`;
  `archiveCategory(context, id)` / `unarchiveCategory(context, id)` →
  `ApiClient.postJson(contextPath(context, '/bank/categories/:id/archive.json'), {})` (and
  `/unarchive.json`); `deleteCategory(context, id)` → `ApiClient.deleteJson(...)`.
- `frontend/assets/js/client/bank/BankClient.js` — add `'category_id'` to the existing
  `TRANSACTION_FIELDS` array (`const TRANSACTION_FIELDS = ['date', 'amount', 'description',
  'notes', 'counterparty']`), the exact same spot `'counterparty'` was added by #384.
  `createTransaction` / `updateTransaction` already whitelist through this array, so no other
  client change is needed to send `category_id` on a transaction.

## Files to Change

- `frontend/assets/js/client/bank/CategoriesClient.js` (new) — list/create/update/archive/
  unarchive/delete.
- `frontend/assets/js/client/bank/BankClient.js` — add `'category_id'` to `TRANSACTION_FIELDS`.
