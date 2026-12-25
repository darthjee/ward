## Description

Add a `Category` entity to the Bank module (`backend/src/bank/`): a flat, per-owner list
(`bank_categories`) with CRUD, archive/unarchive and a guarded hard delete. This is the
foundation sub-issue of #89 (Transaction categories) — nothing else in that split depends on
anything but this landing first.

## Problem

`Transaction` has no way to be classified today, and there is no entity to classify it with.
This sub-issue only builds the classification entity and its management API; assigning a
category to a transaction and the refund-detection logic are out of scope here (tracked
separately, see References).

## Expected Behavior

- A **flat, global category list per owner** (Personal user or organization) — not scoped to
  one account or one account type.
- Each `Category` has: a required `name` (unique per owner among **active** categories,
  case-insensitive/accent-sensitive, same rule as account name uniqueness); a required `kind`
  (`income` / `expense`); an `archivedAt` for archive/unarchive.
- **Archive vs delete** mirrors accounts: archiving hides a category from new-assignment
  pickers while existing references keep it (none exist yet in this sub-issue, but the rule
  must hold once #89's transaction sub-issue lands); hard delete is blocked (`409
  CATEGORY_HAS_TRANSACTIONS`) while any transaction still references it — the guard is built
  now even though no transaction can carry a `categoryId` yet, so the later sub-issue only
  wires an existing check.
- Category management (create, edit, archive, unarchive, delete) needs the **`admin`** role in
  an organization, the same tier as account-structure writes.

## Solution

### Entity & ownership

- New `Category` entity (table `bank_categories`) — a **second** table (besides
  `bank_accounts`) that stores the owner directly: `userId` / `organizationId`, exactly one
  set, same DB check constraint and logical (no physical FK) reference to `auth` as `Account`.
  This widens the Bank module's "only `bank_accounts` stores the owner" rule;
  `modules/bank.md`'s ownership contract needs an explicit carve-out added for this table when
  the permanent docs are updated.
- Fields: `id`; `userId`/`organizationId`; `name` (required, trimmed, ≤255, unique per owner
  among **active** categories — the same case-insensitive/accent-sensitive generated-column
  trick as account name uniqueness); `kind` (`income` / `expense`, required); `archivedAt`
  (nullable, archive/unarchive); `createdAt`/`updatedAt`.
- **Editing while archived** is unrestricted: `name` and `kind` stay editable (no
  `CATEGORY_ARCHIVED` code). The account read-only rule is not mirrored, since a category has no
  ledger to protect. An archived name may duplicate others until it is unarchived.
- No limit on the number of categories per owner.
- No color/icon field for v1; the list is told apart by name and kind alone.

### Database

- One migration creates `bank_categories`, following `bank-create-accounts`: generated
  `active_name_key` column (`utf8mb4_0900_as_cs`), unique indexes `(user_id, active_name_key)`
  and `(organization_id, active_name_key)`, and the exactly-one-owner check, all in raw SQL.
- **This sub-issue also adds `bank_transactions.category_id`**: nullable int, indexed, FK
  `category_id → bank_categories.id ON DELETE RESTRICT`, mapped as `Transaction.categoryId`.
  The FK and the delete guard cannot exist without the column. It is not accepted by any DTO nor
  returned by any response yet.
- The follow-up transaction sub-issue (#387) must **not** add the column or FK again; it only
  exposes the field in the API and adds the refund logic.

### Archive vs delete

Mirrors [accounts.md's Archive vs delete](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md#archive-vs-delete):

- **Archive** is the normal retirement path: it hides the category from new-assignment pickers.
- **Hard delete** only when the category has **no transactions**, otherwise 409
  `CATEGORY_HAS_TRANSACTIONS` with a message pointing to archive. The service checks first, and
  the FK `ON DELETE RESTRICT` covers the race (`ER_ROW_IS_REFERENCED_2` maps to the same 409).
  Success answers 204.
- Archive and unarchive answer 200 and are idempotent.
- Unarchive re-checks the name-uniqueness rule, same as accounts.

### Routes, roles & caching

- New `CategoriesController`, `@OwnerScopedController('bank')`, mounted under both `<base>`
  prefixes like every other bank controller.
- `GET <base>/categories.json` — list, open to every member (read), `user-scoped` cache class.
- `POST categories.json`, `PATCH categories/:id.json`, `POST categories/:id/archive.json` /
  `unarchive.json`, `DELETE categories/:id.json` — all `never` cache class (writes); minimum
  role **`admin`** for every one of them, following the account-structure tier.

### API contract

- Response: `{ id, name, kind, archived_at, created_at, updated_at }`, never the owner fields.
- `GET categories.json?archived=true|false` (default `false`): active only unless `true`, sorted
  by `name` then `id`, no pagination.
- No `GET categories/:id.json`: the edit form reads from the list.
- `POST categories.json` (201) takes `name` and `kind`, both required. `PATCH` takes either,
  optionally; `null` is rejected. Unknown fields answer 400.
- A name clash on create, rename or unarchive answers 409 `CATEGORY_NAME_TAKEN`. Both new codes
  go into `core/http/error-codes.ts`.
- A foreign, unknown or malformed id answers the uniform 404; a too-low org role answers 403.

### Module wiring

- `Category` is registered in `forFeature` of both `BankRoutesModule` (resident) and
  `BankModule` (lazy).
- The service is provided and exported by the lazy `BankModule` and exposed through
  `BankModuleLoader#services()`; the controller is declared in `BankRoutesModule`.
- No proxy change expected, and no Navi warm-up (bank routes are never warmed).

### Documentation

This sub-issue documents what it builds: a new `modules/bank/categories.md`, the ownership
carve-out, entity table and controller list in `modules/bank.md`, the Categories section of
`bank/transactions.md`, and the routes and minimum roles under `backend/routes/bank`.

### Testing strategy

Backend Jest specs under `backend/tests/bank/categories/`, mirroring the account specs: service
and controller (e2e), the owner matrix and org roles (reads for every member, writes `admin`),
lazy loading, and MySQL integration specs for the migration, name uniqueness (case and accent)
and the delete guard with a referencing transaction row.

### Performance & security

No new load concerns: a category list is small (tens of rows per owner), fetched once per page
load. No new attack surface beyond the existing owner-scoped 404/403 pattern and
`@StrictBody()`; `name` is free text, rendered escaped like every other bank text field.
Request and response bodies are never logged.

### Scope boundaries

Out of scope: accepting or returning `categoryId` on transactions, refund detection (#387), any
frontend (#388, #389), hierarchy, color or icon, default/seeded categories.

### Backward compatibility

Additive only: a new table and a nullable column with no backfill.

## Benefits

Lays the foundation every other sub-issue of #89 builds on: the entity, its ownership and
uniqueness rules, its archive/delete lifecycle, and its admin-gated API.

## References

- Parent epic: #89 (Transaction categories)
- Categories: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#categories
- Archive vs delete pattern: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md#archive-vs-delete
- Ownership contract (needs a carve-out for `bank_categories`): https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md#bank-ownership-contract
