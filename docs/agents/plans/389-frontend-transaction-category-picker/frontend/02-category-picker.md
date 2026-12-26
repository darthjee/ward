# Picker in the inline form

- `useLedgerForm.js`: add `categoryOpen` (false by default), `toggleCategory`, and in
  `startEdit` set `categoryOpen: Boolean(transaction.category_id)`.
- `detailHandlers.js`: add `onToggleCategory`. The select is named `categoryId`, so the existing
  `onFieldChange` handles it.
- New `helpers/CategoryFieldHelper.jsx`, rendered only while `categoryOpen`:
  - labelled `select` (`<idPrefix>categoryId`), first option **No category** (value `''`);
  - `Expense` and `Income` `optgroup`s from `offeredCategories` (labels from
    `categories/common/categoryLabels.js`), options labelled with `categoryLabel`, both kinds
    whatever the direction;
  - the selected value is derived with `pickedCategoryId`, so a no-longer-offered pick shows
    **No category**;
  - while `categories` is `null`, disabled with a short hint (e.g. "Categories unavailable.");
  - an empty list offers only **No category**.
- `LedgerFormHelper.jsx`: render the field and a **Category** / **Hide category** link
  (`aria-expanded`) next to Notes and Counterparty; `render` reads `state.categories`.
- No new role or lock rule: the picker stays enabled on cleared and linked rows.

Specs: `useLedgerFormSpec.js`, `detailHandlersSpec.js`, `LedgerFormHelperSpec.js` (grouping,
archived kept only when already assigned, disabled state).

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/detailHandlers.js`
- `frontend/assets/js/components/resources/bank/common/detail/helpers/CategoryFieldHelper.jsx` — new.
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx`
- The matching specs under `frontend/specs/assets/js/components/resources/bank/common/detail/`.
