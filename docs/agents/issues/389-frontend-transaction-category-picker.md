# Issue: Frontend: Transaction category picker

## Description

Add a category field to the transaction create/edit form and show the assigned category in the
ledger. Depends on both the backend `categoryId` field (sub-issue "Backend: Transaction
categoryId & refund detection") and the category list/client introduced by "Frontend:
Categories management page".

## Problem

Even once a transaction can carry a `categoryId` on the backend and categories can be managed
on their own page, there is still no way for a user to actually assign a category to a
transaction, or to see which category a transaction carries, from the transaction UI.

## Expected Behavior

- The transaction create/edit form gets an optional category picker, listing only
  **non-archived** categories (an archived category stays valid and visible on transactions
  that already carry it, but drops out of the picker for new assignments).
- Assigning/clearing a category follows the existing transaction `PATCH` role/lock rules — no
  new restriction beyond what already applies to editing the transaction.
- The ledger shows the assigned category (name) per transaction, when one is set.

## Solution

### Scope

- **In:** the category picker in the ledger's inline create/edit form and the category name on
  ledger rows. Both live in the shared `components/resources/bank/common/detail/` pieces, so
  every account type that uses them gets the feature at once.
- **Out:** category on the transfer and bill-payment creation forms (the backend accepts none
  there; those rows are categorised by editing them), creating a category from the picker, bulk
  assignment, ledger filtering by category (#90), and any category display outside the ledger
  (e.g. the accountant pages).
- Ledger shortcuts (Add payment, Add interest, ...) preselect no category.

### Category picker

- Follow the counterparty pattern (#383/#384): a **Category** toggle next to Notes and
  Counterparty reveals an optional `select`; editing a row that has a category opens it.
- First option is **No category**. The others are grouped by kind (`Expense` / `Income` option
  groups), sorted by name as the list endpoint returns them.
- Both kinds are offered whatever the Out/In direction: an `expense` category on a positive
  provider-expense row is how a refund is recorded.
- List only non-archived categories, plus the edited row's own category when it is archived,
  labelled `<name> (archived)`.

### Loading the categories

- The account detail page loads `CategoriesClient.listCategories(context, { archived: true })`
  once (one request feeds both the picker and the ledger names) and filters on the client.
- Loading it never blocks the ledger. While it is unavailable, rows show no category, the
  revealed field is disabled with a short hint, and `category_id` is **omitted** from the body,
  so an existing assignment is never cleared by accident.
- The list is refetched whenever the account and ledger are reloaded.

### Request body

- Add `category_id` to `TRANSACTION_FIELDS` in `BankClient`.
- Create: send the picked id, omit it when none is picked. Edit: send the picked id, or `null`
  to clear. Resending the current archived category is accepted by the backend.
- No new role or lock rule: cleared and open-ticked rows keep the picker enabled;
  payment-generated rows follow the existing Edit visibility; archived accounts have no form.

### Ledger display

- A muted `Category: <name>` line under the description, above the counterparty, rendered as
  text. An archived category shows as `<name> (archived)`. No category (or an id missing from
  the loaded list) renders nothing. Also shown on archived accounts and in reconcile mode.

### Edge cases

- **422 `CATEGORY_NOT_FOUND`** (archived or deleted while the form was open): show the server
  message on the form, keep the typed values and refetch the categories. A picked category that
  is no longer offered falls back to **No category** on screen and in the body.
- **No categories yet:** the picker offers only **No category**.
- **Changing only the category** counts as an unsaved change for the discard question.
- On provider-expense accounts a category change can turn a row into (or out of) a refund; the
  existing reload after saving covers it.

### Compatibility, caching and security

Frontend only: no API, data or route change and no new dependency. The categories `GET` is
already `user-scoped`. Reads are open to every organization member; category names are rendered
as text.

### Testing strategy

Frontend Jasmine specs for:

- the picker: assign, clear, archived category kept when already assigned, non-archived list
  otherwise, grouping by kind;
- the body and `BankClient` whitelist, including omission while the list is unavailable;
- the failed load and the `CATEGORY_NOT_FOUND` refetch;
- the ledger's category line (active, archived, none).

Manual verification in the running app, in both Personal and organization contexts.

### Documentation

Update `docs/agents/modules/bank/categories.md` (it says the picker and row display are not
built) and `docs/agents/modules/bank/ui.md`.

## Benefits

Completes #89 (Transaction categories) end to end: a user can now classify any transaction from
the transaction UI itself, and see that classification in the ledger — the last missing piece
after the backend field/refund logic and the categories management page.

## References

- Parent epic: #89 (Transaction categories)
- Depends on: "Backend: Transaction categoryId & refund detection" (sub-issue of #89)
- Depends on: "Frontend: Categories management page" (sub-issue of #89)
- Categories: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#categories
