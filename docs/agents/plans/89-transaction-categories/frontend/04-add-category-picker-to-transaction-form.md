# Add the category picker to the transaction form and ledger row

Add a category `<select>` to the inline transaction form and a category label to each ledger
row, following the recent `counterparty` addition (#383/#384) as the template — same three-part
shape (client whitelist field, done in step 01; form field / value-shaping; ledger-row display)
— plus one new wrinkle counterparty didn't have: the categories options list is fetched
separately and must be threaded down to where the form and ledger rows render, since the ledger
response only carries `category_id`, not an embedded category object/name.

- **Field helpers**
  (`frontend/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFields.js`):
  `emptyLedgerValues()` — add `categoryId: ''` to the defaults; `valuesFromTransaction()` — add
  `categoryId: transaction.category_id ?? ''`; add a `categoryIdValue(categoryId, editing)`
  helper mirroring `counterpartyValue()`'s shape (blank → `null` on edit, to clear it; `undefined`
  on create, to omit it) — no trimming needed, it's a select value, just a presence check;
  `validateLedgerValues()` — add the `category_id` entry to the built `body`, the same way
  `counterparty` is added.
- **Inline form rendering**
  (`frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx`):
  add a `renderCategory(state, onChange, categories)` function — `renderControl()` only handles
  `input` / `textarea`, not `<select>`, so this needs its own small render function (markup
  pattern from `AccountFormSelect.jsx`: `<select className="form-select">` with
  `<option value="">No category</option>` plus one `<option>` per **active** category, unless
  the transaction being edited already carries an archived one — then include it too, disabled
  from being chosen again by a different transaction but still shown as the current value,
  per the issue's "archived stays valid on transactions that already carry it" rule). Wire it
  into `render()` alongside `renderNotes` / `renderCounterparty`; render it always visible (no
  toggle), since it's a single select, not optional free text.
- **Ledger row display**
  (`frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx`):
  add a `renderCategory(category)` function mirroring `renderCounterparty(counterparty)`,
  rendered under the description in `renderRow()` alongside
  `renderCounterparty(transaction.counterparty)`. Resolve `transaction.category_id` to a name by
  looking it up in the categories list passed down (next point) — if a transaction's
  `category_id` isn't found in the fetched list (e.g. belongs to an org member's own newly
  created category in another tab), fall back to showing nothing rather than erroring.
- **Plumbing the categories list down**: fetch the categories list once per account-detail page
  load (new small hook, e.g. `useCategoryOptions.js`, calling
  `CategoriesClient.listCategories(context, { archived: false })` plus whatever is needed to
  keep an already-assigned archived category visible — see above) inside
  `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js`, and
  thread the resulting `categories` array through to
  `AccountDetailHelper.jsx`'s `render()` call into both `LedgerFormHelper.render()` (`renderForm`)
  and `LedgerTableHelper.render()`, the same way `canManageAccounts` / `canDelete` are already
  threaded today.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFields.js`
  — `categoryId` in defaults, `valuesFromTransaction`, a `categoryIdValue()` helper, and the
  built request body.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx` —
  new `renderCategory()`, wired into `render()`.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx` —
  new `renderCategory()`, wired into `renderRow()`.
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js` — fetch
  and expose the categories options list.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx` —
  thread `categories` through to both helpers' `render()` calls.
