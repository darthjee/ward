# Update backend docs

Reflect the new entity, routes and accountant change in the backend-facing module docs — these
currently describe the pre-#89 state and explicitly point at this issue as the thing that
changes them.

- `docs/agents/modules/bank.md`:
  - `## Entities` table — add a `Category` row (table `bank_categories`), noting it is a
    **second** table that stores the owner directly.
  - `## Bank ownership contract` — add an explicit carve-out: `bank_categories` is not a child
    record inheriting ownership through an account; it stores `user_id` / `organization_id`
    directly, same check constraint and lookup-index pattern as `bank_accounts`.
  - Routes section — add `CategoriesController` to the list of resident controllers.
- `docs/agents/modules/bank/transactions.md` — `## Categories` section currently reads "Not
  built. `Transaction` has no `categoryId`...". Replace it with the shipped shape: the
  `Category` entity, `categoryId` on `Transaction`, archive vs delete, and a pointer to
  `docs/agents/modules/bank/accounts.md#archive-vs-delete` for the mirrored rules. Remove the
  "Transaction categories: #89" line from `## Deferred`.
- `docs/agents/modules/bank/provider-expense.md` — `### Refunds` section currently says "Not
  exported... Until the Transaction categories epic (#89) can mark a refund...". Replace it with
  the shipped rule (payment + `expense`-kind category → negative export row, mark-sent/unsent
  eligible). Remove "Refunds via categories: #89" from `## Deferred`.
- `docs/agents/backend/routes/bank.md`:
  - Add `CategoriesController` to the controller list and the `## Parts` index.
  - `## Minimum role` table — add the five category routes (`admin` for every write).
  - Add a new `## Categories` part (or point to a new `bank/categories.md` route page, following
    the pattern of `bank/accounts.md`) documenting the five endpoints, matching
    `plan.md`'s Shared contracts table exactly.

## Files to Change

- `docs/agents/modules/bank.md` — entities table, ownership-contract carve-out, controller list.
- `docs/agents/modules/bank/transactions.md` — `## Categories` section, `## Deferred` list.
- `docs/agents/modules/bank/provider-expense.md` — `### Refunds` section, `## Deferred` list.
- `docs/agents/backend/routes/bank.md` — controller list, `## Parts`, `## Minimum role` table,
  new Categories endpoint reference (inline or a new `backend/routes/bank/categories.md`).
