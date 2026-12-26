# Client whitelist, category options and body

- `BankClient`: add `category_id` to `TRANSACTION_FIELDS`; mention `category_id: null` (clears)
  in the `updateTransaction` JSDoc.
- New `controllers/categoryOptions.js`, pure functions shared by the form, body and ledger:
  - `offeredCategories(categories, editing)`: non-archived ones, plus the edited row's own
    `category_id` when archived. List order (by name) is kept.
  - `pickedCategoryId(categories, editing, value)`: the numeric id when `value` matches an
    offered category, else `null`.
  - `categoryLabel(category)`: `name`, or `<name> (archived)`.
- `ledgerFormFields.js`:
  - `emptyLedgerValues` gets `categoryId: ''`, so shortcuts preselect nothing.
  - `valuesFromTransaction` sets `categoryId` to `String(transaction.category_id)` or `''`.
  - `validateLedgerValues` takes a `categories` option (default `null`). When `null` (list
    unavailable), omit `category_id` on create and edit. Otherwise send the picked offered id;
    with none, omit it on create and send `null` on edit.
  - `isDirty` already covers the new value; add a spec proving a category-only change is dirty.
    Keep `validateLedgerValues` under the complexity limit (small `categoryValue` helper).

Specs: `BankClientSpec.js`, `ledgerFormFieldsSpec.js`, new `categoryOptionsSpec.js`.

## Files to Change
- `frontend/assets/js/client/bank/BankClient.js` — whitelist and JSDoc.
- `frontend/assets/js/components/resources/bank/common/detail/controllers/categoryOptions.js` — new.
- `frontend/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFields.js` — value and body.
- `frontend/specs/assets/js/client/bank/BankClient/BankClientSpec.js`
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/categoryOptionsSpec.js` — new.
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/ledgerFormFieldsSpec.js`
