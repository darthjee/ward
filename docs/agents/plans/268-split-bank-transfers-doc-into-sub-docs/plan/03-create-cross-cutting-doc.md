# Create `transfers/cross-cutting.md`

Create `docs/agents/modules/bank/transfers/cross-cutting.md` holding the concerns that span all
operations (about 100 lines).

- Title `# Bank — Transfers → Cross-cutting concerns`, then "Part of [Bank — Transfers](../transfers.md)."
- Move verbatim, in this order, keeping heading text and level:
  `## Concurrency and locks` (201–219), `## Roles and data sensitivity` with its
  `### The transfer field` subsection (221–254), `## Caching` (256–268), `## Performance`
  (270–283), `## Edge cases` (285–299).
- Fix links:
  - `#edit-and-delete` (in Concurrency and locks) → `operations.md#edit-and-delete`.
  - In Performance, "the lock sequence above" → "the lock sequence of
    [Edit and delete](operations.md#edit-and-delete)".
  - `../../architecture/caching.md` → `../../../architecture/caching.md`.

## Files to Change
- `docs/agents/modules/bank/transfers/cross-cutting.md` — new file: concurrency and locks, roles
  and data sensitivity (incl. the `transfer` field), caching, performance, edge cases.
