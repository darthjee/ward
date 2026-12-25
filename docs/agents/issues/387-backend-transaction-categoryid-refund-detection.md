# Issue: Backend: Transaction categoryId & refund detection

## Description

Expose `categoryId` on `Transaction` through the API and use it to detect refunds in the
accountant hand-off, so a provider refund (a positive transaction tagged with an expense-kind
category) reaches the accountant instead of being silently excluded.

The Category entity and its CRUD API (#386) are merged. The column
`bank_transactions.category_id`, its index, its FK (`ON DELETE RESTRICT`),
`Transaction.categoryId` and the `CATEGORY_HAS_TRANSACTIONS` delete guard **already exist**:
this issue adds **no migration**.

## Problem

On a provider-expense account, a payment to the provider and a refund from the provider are
both positive transactions; nothing tells them apart. The accountant hand-off therefore exports
charges only, so a refund never reaches the accountant.

## Expected Behavior

- A transaction has at most one category, assignable on any account type. No backfill.
- On a `for_accountant` provider-expense account:
  - a **charge** (negative) is always in the hand-off, whatever its category (unchanged);
  - a **refund** (positive, category `kind` = `expense`) is in the hand-off;
  - any other positive transaction (no category, or `income` kind) is a payment and stays out.
- A refund is exported **as stored (positive)**. Charges are already exported as negative
  amounts, so the opposite sign makes the refund a negative expense and the totals net
  correctly: charge `-100.00` + refund `30.00` = `-70.00`. No sign is flipped anywhere.

## Solution

### API

- `POST` and `PATCH` of transactions accept an optional `category_id` (integer or `null`;
  `null` clears it, omitted leaves it unchanged).
- Every transaction response and ledger row returns `category_id` (`null` when unset). Names
  and kinds come from `categories.json`; they are not embedded.
- Transfer and bill-payment creation routes do not accept a category; their resulting rows can
  be categorised through `PATCH`. A category is per row, never mirrored to the counterpart.

### Validating the category

- The FK does not check ownership, so the write must: the category has to belong to the active
  owner (`ownerWhere`).
- Unknown, other owner's or wrong-context id → one generic **422 `CATEGORY_NOT_FOUND`** (new
  error code), following the existing body-reference errors (`body-reference-errors.ts`). This
  replaces the earlier "uniform 404" wording: in this codebase 404 is for the route's target,
  and a foreign id referenced in a body answers 422.
- **Archived** category: assigning it is the same 422. Sending back the archived category the
  transaction already has is accepted, so forms that send every field keep working.
- Order: DTO `400`, account / transaction `404`, role `403`, then this `422`, all before any
  `409`.
- A category deleted between the check and the write (FK violation) also answers the 422.

### Edit rules

- `category_id` is one more editable field, like `description`: allowed on cleared and
  open-ticked rows. Archived accounts stay read-only, and a payment-generated row still needs
  `admin`.

### Hand-off

- **Preview:** charges plus refunds of `for_accountant` provider accounts, with the refund's
  category kind joined in `AccountantChargesQuery`. Response shape is unchanged (envelope key
  `charges`); the 1000-row cap counts refunds too.
- **Mark as sent:** accepts charges and refunds of `for_accountant` accounts; a payment is still
  `400`.
- **Mark as unsent:** accepts charges, refunds and any row that already has a mark.
- **`sent_to_accountant_at` in transaction and ledger responses:** present on charges, refunds
  and any row that already has a mark; absent otherwise.
- **Clearing the mark on PATCH:** a sent row loses its mark when the edit flips the amount's
  sign, or when the edit (amount or category) leaves it neither a charge nor a refund. Other
  edits keep it.
- Changing a category's `kind`, or archiving it, never touches stored marks. It only changes
  what later previews compute; a sent row that stopped being a refund keeps its visible mark and
  can be marked as unsent. An archived expense category still makes its rows refunds.

### Accepted trade-off

A payment tagged with an expense-kind category for personal tracking, including one created by a
bill payment, is treated as a refund. No `isRefund` flag or other mechanism is added.

### Owning module, performance and caching

Lazy `bank` module only. No new route, module, dependency or cache class. The added joins are by
primary key.

### Documentation

Update `modules/bank/provider-expense.md` (what counts, refunds, marking), `categories.md`, the
Categories section of `transactions.md`, and `backend/routes/bank/{transactions,accountant,categories}.md`.

### Testing strategy

Backend Jest specs, plus MySQL integration specs for the changed SQL:

- preview: charge always included; positive with no category or an income category excluded;
  positive with an expense category included with a positive amount; archived category;
- marking: refund can be marked and unmarked; payment rejected; previously marked row can be
  unmarked after a `kind` change;
- assignment: set, clear, omit; foreign, cross-context, unknown and archived ids → 422; cleared
  row; payment-generated row; transfer row not mirrored;
- mark clearing on amount sign flip and category change.

### Scope boundaries

Out of scope: multiple categories, auto-categorization, filtering or reports by category, any
frontend (#389). The hand-off UI still words its rows as "charges"; adjusting that is not part
of this issue.

### Backward compatibility

`category_id` is additive; existing transactions stay uncategorised, so current previews are
unchanged until a positive transaction gets an expense category.

## Benefits

A provider refund finally reaches the accountant and nets against the charges.

## References

- Parent epic: #89 (Transaction categories)
- Depends on: #386 (merged)
- Frontend picker: #389
- Refunds: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md#refunds
- Categories: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#categories
