# Wire Categories into the Bank menu and routes

Register the three new pages (list, new, edit — no detail route) into the router tables, the
Bank header dropdown, and the permission gate, reusing the existing registries and hooks
unmodified.

- `frontend/assets/js/components/common/header/bankMenu/helpers/BankMenuHelper.jsx` —
  `BANK_MENU_ENTRIES` gets one new line: `['Categories', '/bank/categories']`.
- `frontend/assets/js/utils/routing/routes.js`:
  - `ROUTES_CONTEXT` — add `['/bank/categories', 'bank-categories']`,
    `['/bank/categories/new', 'bank-category-new']`,
    `['/bank/categories/:categoryId/edit', 'bank-category-edit']` (no detail route).
  - `SECTIONS_CONTEXT` — add `['/bank/categories', '/bank/categories']`, so switching context
    from any bank page lands on the Categories list in the new context, same as every other
    section.
- `frontend/assets/js/components/helpers/AppHelper.jsx` — add the three page-key → component
  entries to the `PAGES` map: `'bank-categories'` → `<BankCategoryList />`, `'bank-category-new'`
  → `<BankCategoryNew />`, `'bank-category-edit'` → `<BankCategoryEdit />`.
- Role gating — reuse existing pieces, no new permission action:
  - `frontend/assets/js/utils/permissions/orgPermissions.js` — Categories' admin gate reuses
    `ACTIONS.MANAGE_ACCOUNTS` (already `admin`-tier) directly.
  - List page's New button / row actions: `useCan(ACTIONS.MANAGE_ACCOUNTS)` (as
    `useAccountList.js` already does for `canManageAccounts`) to decide `canManageCategories`.
  - `BankCategoryNew` / `BankCategoryEdit` pages: call
    `useManageAccountsGate()` (from `frontend/assets/js/components/resources/bank/common/form/
    hooks/useManageAccountsGate.js`, generic, not account-specific) unmodified, and render
    `frontend/assets/js/components/common/PermissionDenied.jsx` when `forbidden` is true, same as
    the account forms.

## Files to Change

- `frontend/assets/js/components/common/header/bankMenu/helpers/BankMenuHelper.jsx` — add the
  Categories entry.
- `frontend/assets/js/utils/routing/routes.js` — add the three routes to `ROUTES_CONTEXT` and
  the one entry to `SECTIONS_CONTEXT`.
- `frontend/assets/js/components/helpers/AppHelper.jsx` — register the three page components.
