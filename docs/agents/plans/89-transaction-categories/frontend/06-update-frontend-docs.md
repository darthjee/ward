# Update frontend docs

- `docs/agents/modules/bank/ui.md`:
  - `## Bank menu` — add Categories to the dropdown list ("Accounts, Debts, Investments,
    Providers, Categories and Calendar" or similar ordering).
  - `## Shared pages` — note the new row-level archive/unarchive/delete action pattern
    introduced for Categories (no detail page), alongside the existing List/Detail/Create-Edit
    prose, so a future reader knows two row-action shapes now exist in this codebase.
  - `## Role-gated controls` (lines ~37-42) — add Categories' New/Edit/Archive/Unarchive/Delete
    to the list of admin-only controls hidden from a `user`.
  - Add a short `## Categories` section (parallel to `## Accounts`/`## Debts`/`## Investments`)
    describing the list columns and the create/edit fields, per
    `plan.md`'s Shared contracts and `frontend/02-add-categories-list-and-form.md`.
- `docs/agents/architecture/frontend/owner-context.md`:
  - `SECTIONS_CONTEXT` / `sectionTarget.js` row list — add the new `/bank/categories` row,
    mirroring the existing prose about `/bank/accounts`, `/bank/debts`, etc.
  - Hidden-controls list — add Categories' admin-only controls, mirroring the account-structure
    entries already there.

## Files to Change

- `docs/agents/modules/bank/ui.md` — Bank menu, Shared pages, Role-gated controls, new
  `## Categories` section.
- `docs/agents/architecture/frontend/owner-context.md` — `SECTIONS_CONTEXT` row, hidden-controls
  list.
