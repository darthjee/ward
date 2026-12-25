# Documentation

`docs/agents/` is the architect's scope; the coordinator does this step or explicitly delegates it.

- New `modules/bank/categories.md`: entity, uniqueness, archive vs delete, roles, API contract.
- `modules/bank.md`: ownership carve-out for `bank_categories`, entity table (`Account` is no
  longer the only table storing the owner), controller list and count (now thirteen), role tiers,
  parts index.
- `modules/bank/transactions.md`, Categories section: the entity and the `category_id` column now
  exist; the API field and refund detection are still pending (#387).
- `backend/routes/bank.md`: controller count, service list, minimum-role table, parts list.
- New `backend/routes/bank/categories.md`.

## Files to Change
- `docs/agents/modules/bank/categories.md` — new.
- `docs/agents/modules/bank.md` — carve-out, entity table, controllers.
- `docs/agents/modules/bank/transactions.md` — Categories section.
- `docs/agents/backend/routes/bank.md` — routes hub.
- `docs/agents/backend/routes/bank/categories.md` — new.
