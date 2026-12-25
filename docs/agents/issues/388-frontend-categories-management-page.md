## Description

Add a **Categories** entry to the Bank menu, with a list page and create / edit pages, not folded
into Settings. The backend CRUD routes already exist (#386, merged).

## Problem

Users have no way to see or manage the category list introduced by #89 (Transaction
categories): no menu entry, no list, no create / edit form.

## Expected Behavior

- **Bank menu**: a **Categories** entry, last in the dropdown (after Calendar), working in both the
  Personal and organization contexts. Switching context from any category page lands on the
  categories list of the new context.
- **List**: name and kind (*Income* / *Expense*), in the server's order (by name), no pagination. A
  *Show archived* toggle also reveals archived rows, marked as such, as in the Accounts list. A
  **New category** button and an empty state with a create button.
- **Row actions**: there is no detail page and rows are not links. Each row has **Edit**,
  **Archive** or **Unarchive**, and **Delete**.
- **Create / Edit**: separate pages with `name` and `kind` only. Both stay editable at any time,
  archived categories included. Saving returns to the list.
- **Roles**: in an organization, a `user` sees the list read-only (no New button and no row
  actions), and the create / edit pages opened by URL show the permission message. `admin` and
  `owner` see everything.

## Solution

### Routes

- `<ui>/bank/categories`, `<ui>/bank/categories/new` and
  `<ui>/bank/categories/:categoryId/edit`, registered in `ROUTES_CONTEXT`, with a
  `/bank/categories` row in `SECTIONS_CONTEXT` and an entry in `BANK_MENU_ENTRIES`.

### Client

A new `CategoriesClient` under `frontend/assets/js/client/bank/` (same shape as `BillsClient.js`):
list (`?archived=`), create, update, archive, unarchive and delete. Bodies are whitelisted to
`name` and `kind`.

### Reused and new pieces

- Reused from `bank/common` (and `common`): `AccountListHeader`, `ArchivedBadge`,
  `EmptyAccountList`, `ConfirmModal`, `BankErrorAlert`, `runLoad`, `classifyError` and
  `useManageAccountsGate`.
- New, under `bank/categories/`: the pages, their hooks, controllers and rendering helpers. The
  account list hook and `AccountFormController` are account-specific and are not reused or
  generalised.

### Permissions

No new action: create, edit, archive and unarchive follow `MANAGE_ACCOUNTS`, and delete follows
`DELETE` (both `admin`), matching the backend tier.

### Row actions

- **Archive / Unarchive** act directly, with no confirmation, as on accounts, then reload the list.
- **Delete** is offered on every row, archived or not, behind a confirmation dialog. The list
  response does not say whether a category is in use, so a `409 CATEGORY_HAS_TRANSACTIONS` shows
  the server's message (which points to archive) in the page alert.
- Action buttons are disabled while a request is in flight.

### Form

- `name`: required, trimmed, at most 255 characters.
- `kind`: required select (*Income* / *Expense*), with nothing preselected on create.
- The edit page reads the category from `categories.json?archived=true`, since there is no
  single-category route. An id not in the list, or a malformed one, shows Not-found.
- Only changed fields are sent on edit; saving with no change returns to the list without a
  request.

### Edge cases

- `409 CATEGORY_NAME_TAKEN` on create or edit: field error on `name`, values kept.
- `409 CATEGORY_NAME_TAKEN` on unarchive: message in the page alert; the archived category can be
  renamed through **Edit** and then unarchived.
- `404` on a row action (category deleted elsewhere): reload the list; if the list itself answers
  404 (not a member), show Not-found.
- `403` (role changed mid-session): the existing permission message and role refresh.
- Network / 5xx: transient alert with Retry. Session expired: nothing (the login modal is open).

### Testing strategy

Jasmine specs mirroring the Accounts ones: client, list (archived toggle, empty state), create /
edit form, row actions including both 409 cases, role gating, routes and Bank menu entry. Manual
verification in the running app, in both contexts.

### Scope boundaries

Out of scope: the transaction category picker and showing categories on ledger rows (#389), any
backend or proxy change, a detail page, color or icon, search, filtering by kind and default
categories.

### Backward compatibility, caching and footprint

Additive and frontend-only: no API, data or dependency change. No new cache class and no Navi
warm-up: bank writes already invalidate the owner's `/bank` prefix, so the list is fresh after
each action. No effect on backend memory.

### Documentation

Update `modules/bank/ui.md` (Bank menu, context switching, role-gated controls, the Categories
pages), the "frontend is not built" note in `modules/bank/categories.md`, and the hidden controls
list in `architecture/frontend/owner-context.md`.

## Benefits

Gives users a working management surface for the category list introduced by #89, reusing the
Bank module's existing list and form patterns.

## References

- Parent epic: #89 (Transaction categories)
- Depends on: #386 (merged)
- Frontend picker: #389
- Categories: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/categories.md
