# Routes, menu and page wiring

Done last so no entry points at a missing page. `entryResolution.js` and `sectionTarget.js` read the route tables and need no change; context switching from any category page then lands on the new context's list.

## Files to Change
- `FE/utils/routing/routes.js` — add to `ROUTES_CONTEXT` `/bank/categories` (`bank-categories`), `/bank/categories/new` (`bank-category-new`), `/bank/categories/:categoryId/edit` (`bank-category-edit`); add the `/bank/categories` row to `SECTIONS_CONTEXT` and its JSDoc.
- `FE/components/common/header/bankMenu/helpers/BankMenuHelper.jsx` — append `Categories` last, after Calendar; update the JSDoc.
- `FE/components/helpers/AppHelper.jsx` — import the three pages and add the three keys to `PAGES`.
- `SP/utils/routing/HashRouteResolverSpec.js` — rows in the `bank routes` table.
- `SP/utils/routing/sectionTargetSpec.js` — section row and switching cases.
- `SP/components/common/header/bankMenu/helpers/BankMenuHelperSpec.js` — it asserts the exact entry list; update entries, order and title.
- `SP/components/helpers/AppHelperSpec.js` — three key-to-page rows.
