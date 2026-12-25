# Frontend Plan: Transaction categories

Main plan: [plan.md](plan.md)

## Shared contracts

See [plan.md → Shared contracts](plan.md#shared-contracts) for the full `Category` route table,
field rules, and the `category_id` transaction field. Frontend consumes this contract; it does
not decide any of it. Two points worth restating here since they shape the frontend design:

- Category management controls (New / Edit / Archive / Unarchive / Delete) gate on the same
  `admin`-tier permission already used for account-structure writes
  (`ACTIONS.MANAGE_ACCOUNTS`) — no new permission action.
- An archived category stays a valid, assignable value on transactions that already carry it; it
  only drops out of the **new-assignment picker** (the transaction-form `<select>`), per
  `docs/agents/modules/bank/accounts.md#archive-vs-delete`'s mirrored rule — so the category
  picker's options list should normally exclude archived categories unless the transaction being
  edited already carries one.

## Steps

- [01 — Add the categories API client](frontend/01-add-categories-client.md)
- [02 — Add the Categories list and create/edit pages](frontend/02-add-categories-list-and-form.md)
- [03 — Wire Categories into the Bank menu and routes](frontend/03-wire-categories-routes-and-menu.md)
- [04 — Add the category picker to the transaction form and ledger row](frontend/04-add-category-picker-to-transaction-form.md)
- [05 — Add frontend tests](frontend/05-add-frontend-tests.md)
- [06 — Update frontend docs](frontend/06-update-frontend-docs.md)

## CI Checks

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes

- Categories is a new, parallel vertical modeled on Debts/Providers for the list shape, but it
  cannot reuse `useAccountList` / `BankAccountsLoader` / `AccountFormController` / `sections.js`
  / `accountTypeGuard.js` unmodified — those are account-resource-specific (tied to
  `BankClient`, account types, and detail-page navigation). Build small parallel modules that
  mirror their shape instead of importing them directly.
- Categories has **no detail page**: archive/unarchive/delete act directly from the list row —
  a genuinely new UI pattern here. `TransferRowActionsHelper.jsx`'s inline row-action buttons are
  the closest existing precedent; `ConfirmModal.jsx` is reusable as-is for the Delete
  confirmation.
