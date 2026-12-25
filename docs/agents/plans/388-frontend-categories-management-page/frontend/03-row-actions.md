# Row actions

Each row has Edit, Archive or Unarchive, and Delete.

- Archive / Unarchive follow `MANAGE_ACCOUNTS`, act without confirmation and reload the list. Delete follows `DELETE`, is offered on every row (archived or not) behind `ConfirmModal`.
- A `user` sees no row actions.
- All row buttons are disabled while a request is in flight.
- Success reloads; 404 reloads; `409 CATEGORY_HAS_TRANSACTIONS` and `409 CATEGORY_NAME_TAKEN` (unarchive) show the server's message in the page alert; 403 shows the existing permission message; network / 5xx shows a transient alert whose Retry repeats the action (`error.retry`); session expired does nothing.

## Files to Change
- `FE/BANK/categories/common/CategoryRowActions.jsx` — new component.
- `FE/BANK/categories/pages/controllers/CategoryActionsController.js` — new.
- `FE/BANK/categories/pages/BankCategoryList.jsx`, `pages/helpers/BankCategoryListHelper.jsx`, `pages/hooks/useCategoryList.js` — wire actions and the modal.
- Mirrored specs, including both 409 cases, 404 and role gating.
