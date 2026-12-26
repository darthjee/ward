# Bank — Categories

[Bank module](../bank.md) holds the entity list and the ownership contract. The endpoints are in
[Routes — Bank → Categories](../../backend/routes/bank/categories.md).

A category classifies transactions. The list is **flat and global per owner** (Personal or one
organization): it is not scoped to an account or an account type, has no hierarchy, no color or
icon, no seeded defaults and no limit on its size.

A transaction has at most one category, assignable on any account type (see
[Assignment](#assignment)). Categories are managed on the
[Categories pages](ui.md#categories). A transaction's category is picked on the ledger's inline
form and shown on its ledger row (see [Transaction category](ui.md#transaction-category)).

## Entity

`Category` (`bank_categories`):

| Field | Rule |
|---|---|
| `userId` / `organizationId` | The owner, exactly one set (DB check); logical references to `auth`, no FK |
| `name` | Required, trimmed, at most 255 characters, unique per owner among active categories |
| `kind` | Required; `income` or `expense` |
| `archivedAt` | Nullable; set by archive, cleared by unarchive |
| `createdAt` / `updatedAt` | Timestamps |

`name` and `kind` stay editable while a category is archived: unlike an account, it has no ledger
to protect.

`bank_transactions.category_id` is a nullable indexed FK to `bank_categories.id`
`ON DELETE RESTRICT`. The FK does not check that the category and the transaction's account have
the same owner, so the write does (see [Assignment](#assignment)).

## Assignment

- `category_id` is optional on the transaction `POST` and `PATCH`: `null` clears it, omitted
  leaves it unchanged. Every transaction response and ledger row returns it; names and kinds come
  from the category list.
- The category must belong to the active owner. An unknown, other owner's or wrong-context id, or
  one deleted before the write, answers one generic **422 `CATEGORY_NOT_FOUND`**.
- Assigning an **archived** category is the same 422; resending the archived category the
  transaction already has is accepted.
- It is one more editable field: allowed on cleared and open-ticked rows. Archived accounts stay
  read-only, and a payment-generated row still needs `admin`.
- Transfer and bill-payment creation routes accept no category; their rows can be categorised
  through `PATCH`. A category is per row, never mirrored to the counterpart.
- On a provider-expense account an `expense`-kind category turns a positive row into a
  [refund](provider-expense.md#refunds).

## Name uniqueness

The same rule as [account names](accounts.md#name-uniqueness): case-insensitive and
accent-sensitive, among **active** categories of one owner, whatever their `kind`. It is enforced
by a generated `active_name_key` column with the unique indexes `(user_id, active_name_key)` and
`(organization_id, active_name_key)`. A clash on create, rename or unarchive answers
**409 `CATEGORY_NAME_TAKEN`**. An archived name may duplicate others until it is unarchived.

## Archive vs delete

- **Archive is the normal retirement path.** It hides the category from new-assignment pickers,
  while existing references keep it. Archive and unarchive are idempotent.
- **Hard delete** is only for a category with **no transactions**, otherwise
  **409 `CATEGORY_HAS_TRANSACTIONS`**, with a message pointing to archive. The service checks
  first, and the FK `ON DELETE RESTRICT` covers the race (same 409).

## Roles

Reads are open to every member. Create, edit, archive, unarchive and delete need `admin`, the
tier of the account structure.
