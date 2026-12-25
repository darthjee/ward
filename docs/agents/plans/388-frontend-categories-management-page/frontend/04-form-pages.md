# Create and edit pages

Separate pages with `name` and `kind` only, editable even when archived; saving returns to the list.

- Gate both pages with `useManageAccountsGate()` and `PermissionDenied`. A forbidden role skips the edit load; `fields` stays `null` while the role is unknown. Use `itGatesThePageByRole` from `frontend/specs/support/roleGatedPageExamples.js`.
- Build the form state on `useBankAccountForm`, with `AccountFormInput` and `AccountFormSelect` (`placeholder` so `kind` has nothing preselected).
- Edit loads with `listCategories(context, {archived: true})` and picks `String(category.id) === categoryId`; a missing or malformed id renders `NotFound`.
- Edit sends only changed fields; no change navigates to the list without a request.
- `409 CATEGORY_NAME_TAKEN` sets `fieldErrors.name` and keeps the values. A 404 on submit renders `NotFound`.
- Export the pure handler and route-reading builders from the hook, as `useBillForm.js` does.

## Files to Change
- `FE/BANK/categories/pages/BankCategoryNew.jsx`, `BankCategoryEdit.jsx` — pages.
- `FE/BANK/categories/pages/helpers/BankCategoryFormHelper.jsx` — form rendering.
- `FE/BANK/categories/pages/hooks/useCategoryForm.js` — new.
- `FE/BANK/categories/pages/controllers/CategoryFormController.js` — new.
- `FE/BANK/categories/pages/controllers/categoryLoad.js` — add the edit load.
- Mirrored specs (page specs may follow the accounts convention, `BankCategoryFormPagesSpec.js`).
