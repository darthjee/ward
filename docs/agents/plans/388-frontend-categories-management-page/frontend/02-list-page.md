# List page

Name and kind, server order, no pagination; rows are not links.

- Reuse `AccountListHeader` (title `Categories`, `base={CATEGORIES_BASE}`, `newLabel="New category"`, `canCreate` from `useCan(ACTIONS.MANAGE_ACCOUNTS)`; its toggle uses `?archived=true`), `EmptyAccountList` (`href={null}` hides the button for a `user`), `ArchivedBadge` (`account={category}`), `BankErrorAlert` and `runLoad` / `buildLoadEffect`.
- A list 404 (not a member) renders `NotFound`.
- Keep `loadError` and `actionError` as separate state, so a reload after an action does not wipe the action's message. A load error's Retry reloads the list.

## Files to Change
- `FE/BANK/categories/pages/BankCategoryList.jsx` — page.
- `FE/BANK/categories/pages/helpers/BankCategoryListHelper.jsx` — header, table, badge, empty state.
- `FE/BANK/categories/pages/hooks/useCategoryList.js` — list state.
- `FE/BANK/categories/pages/controllers/categoryLoad.js` — list load effect.
- Mirrored specs: archived toggle, empty state, role gating, load errors.
