# Add the Categories list and create/edit pages

Build the Categories vertical under `frontend/assets/js/components/resources/bank/categories/`,
reusing the generic `bank/common` pieces as-is and writing small parallel modules where the
existing account-specific hooks/controllers don't fit (no detail page, no account types).

**Reusable as-is** (generic, no `account` / `BankClient` coupling):
`AccountListHeader.jsx` (title, *Show/Hide archived* toggle, create button gated by `canCreate`),
`EmptyAccountList.jsx`, `ArchivedBadge.jsx` (reads `.archived_at` off any object),
`BankErrorAlert.jsx`, `ConfirmModal.jsx`, `AccountFormInput.jsx` / `AccountFormSelect.jsx` (the
exact template for the `kind` `income`/`expense` field).

**New, parallel modules** (mirror the shape of the account-specific ones, don't import them):

- `useCategoryList.js` + `CategoriesLoader.js` — mirror `useAccountList.js` /
  `BankAccountsLoader.js`'s shape exactly, but call `CategoriesClient.listCategories` instead of
  `BankClient.listAccounts`, and expose `canManageCategories` from
  `useCan(ACTIONS.MANAGE_ACCOUNTS)` (see step 03).
- `BankCategoryList` page — list columns name / kind / archived state, sorted by name, no
  pagination; `AccountListHeader` for the *Show archived* toggle and **New …** button;
  `EmptyAccountList` for the empty state. **Row-level actions** (new pattern, since Categories
  has no detail page): inline `<Button variant="link">` Archive / Unarchive per row (direct
  call, no confirmation) and Delete per row behind `ConfirmModal` — follow
  `TransferRowActionsHelper.jsx`'s shape for non-navigating, per-row action buttons. Every
  row-level write button is hidden for a non-`admin` org member (step 03).
- A lean category form controller (not `AccountFormController.js`, which always navigates to
  `detailHash(account.id)` after submit) that submits `name` + `kind` and navigates back to the
  **list** (`/bank/categories`) on success, since there is no detail page to land on. Structure
  it like `useBankAccountForm.js` (context / fields / fieldErrors / pending / notFound state
  shape) scaled down to two fields.
- `BankCategoryNew` / `BankCategoryEdit` pages using the form controller above + the reused
  `AccountFormInput` (`name`) and `AccountFormSelect` (`kind`, options `income` / `expense`).

## Files to Change

- `frontend/assets/js/components/resources/bank/categories/pages/BankCategoryList.jsx` (new).
- `frontend/assets/js/components/resources/bank/categories/pages/BankCategoryNew.jsx`,
  `BankCategoryEdit.jsx` (new).
- `frontend/assets/js/components/resources/bank/categories/hooks/useCategoryList.js` (new).
- `frontend/assets/js/components/resources/bank/categories/controllers/CategoriesLoader.js`
  (new).
- `frontend/assets/js/components/resources/bank/categories/controllers/CategoryFormController.js`
  (new) — submit + navigate-to-list.
- `frontend/assets/js/components/resources/bank/categories/helpers/BankCategoryListHelper.jsx`
  (new) — row rendering + inline archive/unarchive/delete actions, mirroring
  `TransferRowActionsHelper.jsx`'s non-navigating action-button shape.
