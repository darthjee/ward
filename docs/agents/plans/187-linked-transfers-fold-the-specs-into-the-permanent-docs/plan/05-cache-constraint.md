# Cache constraint

Record that bank writes invalidate the whole owner prefix (`/bank` or `/orgs/<id>/bank`) via
the class-level `InvalidatesOwner()` of `@OwnerScopedController`, so a transfer create,
mirrored PATCH, delete-both, link or unlink clears both ledgers, both account details and the
account lists at once. State the constraint: **if bank ever moves to per-account
invalidation, every transfer write must list both accounts' paths.**

- In `modules/bank/transfers.md` (its *Caching* section from step 02).
- In `architecture/caching.md`, one bullet under *Invalidation* after the decorator table,
  linking to the transfers page; and/or in `modules/bank.md`'s *Cache classes* section. Pick one
  canonical place plus a link from the other.

## Files to Change

- `docs/agents/modules/bank/transfers.md` — Caching section.
- `docs/agents/architecture/caching.md` — constraint bullet.
- `docs/agents/modules/bank.md` — optional link from *Cache classes*.
