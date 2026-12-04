# Update entry pages (hub and bank module)

`docs/agents/backend/routes.md`:

- The Bank entry keeps linking `routes/bank.md`; replace "Complete: every bank route is listed
  there." with a sentence saying the index holds the cross-cutting rules (base paths, shared
  rules, minimum role, settings) and each part holds one controller (or a tightly coupled
  pair).
- List the seven parts beneath it as nested bullets linking `routes/bank/<part>.md`.
- Add a convention note: a split domain page uses `<domain>.md` (index with cross-cutting
  rules) plus `<domain>/<part>.md` (one part per controller or tightly coupled controller
  pair). No size/controller-count trigger (`auth.md` stays unsplit).

`docs/agents/modules/bank.md`:

- Leave the `:30` bare link and the `:96` `#minimum-role` link as they are.
- In `## Routes`, keep `See [Routes — Bank](../backend/routes/bank.md)` and add the parts a
  reader of that section most likely needs: accounts, transactions, bills
  (`../backend/routes/bank/accounts.md`, `.../transactions.md`, `.../bills.md`).

`docs/agents/index.md` and `docs/agents/summary.md` are not edited.

## Files to Change

- `docs/agents/backend/routes.md` — Bank entry, part list, split convention note
- `docs/agents/modules/bank.md` — `## Routes` gains links to three parts
