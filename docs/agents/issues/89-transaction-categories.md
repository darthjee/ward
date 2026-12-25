# Issue: Transaction categories

## Description

Add a **Category** to the Bank module so transactions can be labelled, driven by one concrete
use case: telling a provider **refund** apart from a **payment**, so it can be exported to the
accountant as a negative business expense instead of being excluded entirely. Covers regular
transactions, bills and provider-expense accounts. Categories are a flat, per-owner list (not
per account or per account type), with a required income/expense `kind` that also powers the
refund detection on provider-expense accounts.

## Problem

`Transaction` has no way to be classified today. Two problems follow directly from that:

- **Refunds and payments are indistinguishable.** On a provider-expense account, a payment to
  the provider and a refund from the provider are both positive transactions; nothing tells
  them apart. The accountant hand-off (`provider-expense.md#accountant-hand-off`) therefore
  exports charges only and excludes every positive transaction, so a refund never reaches the
  accountant as the negative business expense it actually is.
- **No general-purpose way to label spending.** Users have no way to group transactions by
  purpose (groceries, utilities, …) for their own tracking, on any account type.

## Expected Behavior

- A **flat, global category list per owner** (Personal user or organization) — not scoped to
  one account or one account type. The same category (e.g. "Refund") can be assigned on any
  account type.
- Each `Category` has: a required `name` (unique per owner among **active** categories,
  case-insensitive/accent-sensitive, same rule as account names); a required `kind`
  (`income` / `expense`); an `archivedAt` for archive/unarchive.
- `Transaction` gets a single, nullable `categoryId` (already decided, no backfill), editable
  through the existing transaction `PATCH` and its existing role/lock rules. No multi-category
  tagging.
- **Archive vs delete** mirrors accounts: archiving hides a category from new-assignment
  pickers while existing transactions keep it; hard delete is blocked (`409
  CATEGORY_HAS_TRANSACTIONS`) while any transaction still references it.
- **Refund detection on provider-expense accounts** — a charge (negative transaction) is always
  a business expense, unchanged. A payment (positive transaction) is normally excluded from the
  accountant hand-off, *unless* its category's `kind` is `expense` — then it is a refund,
  exported as a **negative** amount (the transaction itself stays stored positive).
- **No hierarchy, no color/icon, no auto-categorization, no multi-category tagging** — all
  explicitly out of scope for this epic (see Solution → Scope boundaries).
- Category management (create, edit, archive, unarchive, delete) needs the **`admin`** role in
  an organization, the same tier as account-structure writes; assigning a category to a
  transaction stays at the existing `user` tier for everyday transaction edits.
- **Categories get their own Bank menu entry** — a new sibling to Accounts / Debts /
  Investments / Providers / Calendar, built on the same shared `bank/common` list +
  create/edit pieces (not folded into Settings): a plain list (name, kind, archived state), a
  *Show archived* toggle exactly like the Accounts list, and a create/edit form (name, kind).

## Solution

### Entity & ownership

- New `Category` entity (table `bank_categories`) — a **second** table (besides
  `bank_accounts`) that stores the owner directly: `userId` / `organizationId`, exactly one
  set, same DB check constraint and logical (no physical FK) reference to `auth` as `Account`.
  This widens the Bank module's "only `bank_accounts` stores the owner" rule; categories aren't
  scoped to one account, so they can't inherit ownership through a parent record the way every
  other child table does. `modules/bank.md`'s ownership contract needs an explicit carve-out
  added for this table when the permanent docs are updated.
- Fields: `id`; `userId`/`organizationId`; `name` (required, trimmed, ≤255, unique per owner
  among **active** categories — the same case-insensitive/accent-sensitive generated-column
  trick as account name uniqueness); `kind` (`income` / `expense`, required); `archivedAt`
  (nullable, archive/unarchive); `createdAt`/`updatedAt`.
- No color/icon field for v1; the list is told apart by name and kind alone.

### Assignment on `Transaction`

- Single nullable `categoryId` (as already decided), editable through the existing transaction
  `PATCH` and its existing role/lock rules — category is just one more editable field, not a
  new lock (a cleared or payment-generated transaction keeps its existing restrictions).
- No multi-category tagging and no auto-categorization/suggestion from the description — both
  explicitly out of scope (see Scope boundaries).

### Archive vs delete

Mirrors accounts.md's [Archive vs delete](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md#archive-vs-delete):

- **Archive** is the normal retirement path: it hides the category from new-assignment pickers;
  transactions already carrying it keep it, no relabeling, no data loss.
- **Hard delete** only when the category has **no transactions** — otherwise 409
  `CATEGORY_HAS_TRANSACTIONS` (real FK `bank_transactions.category_id → bank_categories.id ON
  DELETE RESTRICT`, same pattern as `account_id`), pointing to archive instead.
- Unarchive re-checks the name-uniqueness rule, same as accounts.

### Kind and refund detection

- `kind` is required (`income` / `expense`) on every category — no third/neutral value.
- This directly operationalizes the "categories cover it" decision already recorded in
  provider-expense.md's [Alternatives considered](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md#alternatives-considered):
  **no new `isRefund` flag**. On a provider-expense account, the accountant hand-off's "what
  counts" rule becomes:
  - a **charge** (negative transaction) is always a business expense, unchanged;
  - a **payment** (positive transaction) is normally excluded, *unless* its category's `kind`
    is `expense` — then it's a refund, included in the export as a **negative** amount (the
    transaction itself stays stored positive; only the export line flips sign).
- Trade-off accepted: a user who tags an ordinary payment with an unrelated expense-kind
  category for personal tracking will have it swept into the export too; no narrower/dedicated
  refund mechanism is added.

### Category management UI

A new **Categories** entry in the Bank menu (`bank/ui.md`'s dropdown: Accounts, Debts,
Investments, Providers, Calendar, now plus Categories), built on the existing shared
`bank/common` list and create/edit pieces, not folded into Settings:

- **List** — name, kind, archived state; sorted by name, no pagination (small list); a *Show
  archived* toggle reveals archived rows, marked as such, exactly like the Accounts list; a
  **New …** button and an empty state.
- **Create / Edit** — `name` and `kind` only, both editable at any time (see Edge cases for
  what changing `kind` after assignment does and doesn't affect).
- **Detail** — not needed; archive/unarchive/delete act directly from the list row, as there's
  no ledger or sub-page to show.

### Routes, roles & caching

- New `CategoriesController`, `@OwnerScopedController('bank')`, mounted under both `<base>`
  prefixes like every other bank controller.
- `GET <base>/categories.json` — list, open to every member (read), `user-scoped` cache class.
- `POST categories.json`, `PATCH categories/:id.json`, `POST categories/:id/archive.json` /
  `unarchive.json`, `DELETE categories/:id.json` — all `never` cache class (writes); minimum
  role **`admin`** for every one of them, following the account-structure tier (create, edit,
  archive, unarchive, delete an account all need `admin` today), not the lighter `user` tier
  used for everyday writes like transactions and bills.
- Assigning a category to a transaction uses the existing transaction `PATCH` route and its
  existing role rules — no new role surface there.
- A foreign or cross-context category id in a transaction body resolves the same way every
  other foreign id does: unknown or foreign id → uniform 404, checked before any 409.

### Scope boundaries (explicit non-goals for this epic)

- Budgets or spending reports/analytics by category.
- Auto-categorization or suggested categories from the transaction description.
- Multiple categories per transaction (tags).
- Nested/hierarchical categories — a flat list ships first; a later `parentId` column could be
  added nullable with no backfill if ever needed.
- Color or icon fields.
- Per-account or per-account-type category lists.

### Alternatives considered

- **A new `isRefund` boolean or `kind` column on `Transaction`** — rejected; already rejected in
  provider-expense.md's alternatives list in favour of categories covering it.
- **Per-account or per-account-type category lists** — rejected in favour of one flat per-owner
  list, reusable across every account type.
- **Hierarchical categories now** — deferred; a flat list ships first, and a later `parentId`
  column can be added nullable with no backfill, the same pattern `categoryId` itself follows.
- **Deriving the owner through an account, like every other bank child record** — not possible:
  categories aren't scoped to one account, so they need their own owner columns, same as
  `Account`.

### Edge cases

- Changing a category's `kind` after it's been assigned doesn't retroactively change anything
  already sent to the accountant (`sentToAccountantAt` behaves exactly like today's "editing a
  sent charge keeps the mark"); it only changes what future hand-off previews compute.
- A category name clash follows the exact account rule: case-insensitive, accent-sensitive,
  scoped to active categories only; archived names are free.
- An archived category stays valid and visible on transactions that already carry it; it just
  drops out of the picker for new assignments.

### Testing strategy

Follows existing Bank module conventions: backend Jest specs for the entity, service and
controller (mirroring `Account`/`Transaction` specs), frontend Jasmine specs for the new
Categories page and the transaction-form category picker, manual verification in the running
app.

### Performance & security

- No new load concerns: a category list is small (tens of rows per owner), fetched once per
  page load.
- No new attack surface beyond the existing owner-scoped 404/403 pattern and `@StrictBody()`;
  `name` is free text, rendered escaped like every other bank text field.

### Backward compatibility

`categoryId` is a nullable FK with no backfill; existing transactions stay uncategorised.

### Owning module & memory footprint

Lives inside the existing lazy `bank` module (new entity, service, controller under
`backend/src/bank/`) — no new module. Memory footprint is negligible: a small reference table,
loaded lazily like the rest of the module.

### References

- Categories: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#categories
- Refunds: https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/provider-expense.md#refunds
- Archive vs delete pattern (mirrored for categories): https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md#archive-vs-delete
- Ownership contract (needs a carve-out for `bank_categories`): https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md#bank-ownership-contract

## Benefits

- Unblocks the accountant hand-off's known gap: a provider refund finally exports as the
  negative business expense it actually is, instead of being silently excluded.
- Gives every account type a lightweight, reusable way to label transactions for personal
  tracking, with no data migration risk (nullable FK, no backfill).
- Reuses the Bank module's existing patterns end to end (ownership, name uniqueness, archive vs
  delete, roles, caching), so it adds no new concepts to reason about.
