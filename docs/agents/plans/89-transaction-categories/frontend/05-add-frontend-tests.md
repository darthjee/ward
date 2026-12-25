# Add frontend tests

Mirror the source tree 1:1 under `frontend/specs/assets/js/...`, following the closest existing
analogues for each new/changed module.

- `CategoriesClient.js` → `frontend/specs/assets/js/client/bank/CategoriesClientSpec.js`,
  template: `CalendarClientSpec.js` (standalone client, not nested under `BankClient/`).
- `useCategoryList.js` / `CategoriesLoader.js` →
  `frontend/specs/assets/js/components/resources/bank/common/list/hooks/useCategoryListSpec.js`
  and `.../controllers/CategoriesLoaderSpec.js`, templates: whatever specs exist there for
  `useAccountListSpec.js` / `BankAccountsLoaderSpec.js`.
- `BankCategoryList` / `BankCategoryNew` / `BankCategoryEdit` pages → new
  `frontend/specs/assets/js/components/resources/bank/categories/pages/` tree, mirroring
  `.../debts/pages/` (list, new, edit + their helpers/controllers specs) — including a spec for
  the new row-level archive/unarchive/delete actions (`ConfirmModal` confirmation on delete,
  direct call on archive/unarchive), since this is a new UI pattern with no existing spec to
  extend.
- Role gating: a spec asserting the New button and row actions are hidden for a `user` org
  member and shown for `admin`/`owner`, mirroring however the equivalent Accounts-list spec
  asserts `canManageAccounts`-gated controls.
- Transaction-form category picker and ledger-row display: extend the existing
  `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/
  ledgerFormFieldsSpec.js`, `.../helpers/LedgerFormHelperSpec.js` and
  `.../helpers/LedgerTableHelperSpec.js` with category cases parallel to their existing
  counterparty cases (assign on create, clear on edit, display resolved name on a ledger row,
  archived-but-already-assigned category still shown as a selectable current value).

## Files to Change

- `frontend/specs/assets/js/client/bank/CategoriesClientSpec.js` (new).
- `frontend/specs/assets/js/components/resources/bank/common/list/hooks/useCategoryListSpec.js`,
  `.../controllers/CategoriesLoaderSpec.js` (new).
- `frontend/specs/assets/js/components/resources/bank/categories/pages/...` (new tree).
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFieldsSpec.js`,
  `.../helpers/LedgerFormHelperSpec.js`, `.../helpers/LedgerTableHelperSpec.js` — extend with
  category cases.
