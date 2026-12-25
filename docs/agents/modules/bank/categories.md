# Bank — Categories

[Bank module](../bank.md) holds the entity list and the ownership contract. The endpoints are in
[Routes — Bank → Categories](../../backend/routes/bank/categories.md).

A category classifies transactions. The list is **flat and global per owner** (Personal or one
organization): it is not scoped to an account or an account type, has no hierarchy, no color or
icon, no seeded defaults and no limit on its size.

The entity and its management API exist. Assigning a category to a transaction and telling a
provider refund apart from a payment are not built
([#387](https://github.com/darthjee/ward/issues/387)), and neither is any frontend
([#388](https://github.com/darthjee/ward/issues/388),
[#389](https://github.com/darthjee/ward/issues/389)).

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
`ON DELETE RESTRICT`. No DTO accepts it and no response returns it yet. The FK does not check
that the category and the transaction's account have the same owner, so whatever assigns a
category must check that.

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
