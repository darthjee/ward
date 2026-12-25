# Client and pure logic

Add the API client and the data helpers the pages build on, with their specs.

- `CategoriesClient`, same shape as `BillsClient.js`: `listCategories(context, {archived})`, `createCategory`, `updateCategory`, `archiveCategory`, `unarchiveCategory`, `deleteCategory`. Bodies are whitelisted to `name` and `kind` with `whitelist` from `client/bank/accountBodies.js`.
- `categoryFields.js`: empty fields (no `kind` preselected), fields from a category, validation and changed-fields diff. `name` is required, trimmed, at most 255 code points (`[...trimmed].length`, matching the backend); `kind` is required.

## Files to Change
- `FE/client/bank/CategoriesClient.js` — new client.
- `FE/BANK/common/sections.js` — add `CATEGORIES_BASE = '/bank/categories'` (not to the account-type maps).
- `FE/BANK/categories/common/categoryLabels.js` — `Map` of kind to `Income` / `Expense`.
- `FE/BANK/categories/pages/controllers/categoryFields.js` — new.
- `SP/client/bank/CategoriesClientSpec.js`, `SP/BANK/common/sectionsSpec.js` and specs for the two new helpers.
