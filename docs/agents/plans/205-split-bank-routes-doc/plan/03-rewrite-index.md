# Rewrite `bank.md` as the index

Reduce `docs/agents/backend/routes/bank.md` to the cross-cutting content, in this order:

1. `# Routes — Bank` and the intro paragraph, unchanged (still "ten thin resident controllers",
   no `TransfersController` — correcting that is #187's job).
2. `## Shared rules`, unchanged (its `[Minimum role](#minimum-role)` link stays local).
3. `## Minimum role`, heading text and content unchanged, including the
   **Payment-generated transactions** paragraph (it describes role enforcement).
4. `## Settings`, moved up from its current place between reconciliation locks and provider
   bills, content unchanged.
5. New `## Parts` list linking the seven parts, one line each, e.g.
   `- [Accounts](bank/accounts.md) — AccountsController: ...`. Keep descriptions to the
   controller name(s); this list is permitted new prose.

Remove every section moved in step 02. The index must contain no controller endpoint table
except the Settings one.

## Files to Change

- `docs/agents/backend/routes/bank.md` — becomes the index
