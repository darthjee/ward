# Retarget external references

Update every reference to a moved section so it points to the new sub-doc:

- `docs/agents/specs.md` line ~150: `[architecture/frontend.md](architecture/frontend.md#permissions-organization-roles)`
  → `[architecture/frontend/owner-context.md](architecture/frontend/owner-context.md#permissions-organization-roles)`.
- `docs/agents/modules/auth/organizations.md` lines ~10, ~122, ~284, ~288: four
  `../../architecture/frontend.md#owner-context-organizations` links →
  `../../architecture/frontend/owner-context.md`.
- `docs/agents/modules/bank/ui.md` lines ~7, ~41: two
  `../../architecture/frontend.md#owner-context-organizations` links →
  `../../architecture/frontend/owner-context.md`. Line ~49's plain
  `../../architecture/frontend.md` link stays.
- `docs/agents/modules/auth/user-approval.md` line ~22:
  `../../architecture/frontend.md#user-approval` → `../../architecture/frontend/user-approval.md`.
- `docs/agents/modules/auth/device-authorization.md` line ~12: prose
  "see `docs/agents/architecture/frontend.md`'s "Auth flow" section" → "see
  `docs/agents/architecture/frontend/auth-flow.md`".
- `docs/agents/folder-structure.md` line ~85: `architecture/` row — mention
  `frontend.md` with `frontend/auth-flow.md`, `frontend/user-approval.md`,
  `frontend/owner-context.md`, `frontend/api-errors.md` (same style as the `modules/` row's
  `bills.md` with `bills/...`). Also add the existing but missing `caching.md` and
  `security.md` only if trivially accurate; otherwise leave the rest of the row untouched.

Review only (expected to stay valid, no change): `AGENTS.md` line ~54,
`docs/agents/architecture.md` line ~16, `docs/agents/contributing.md` line ~130,
`docs/agents/architecture/infra.md` line ~6 — all point at the plain `frontend.md`, which
remains the entry point.

## Files to Change

- `docs/agents/specs.md` — retarget permissions anchor
- `docs/agents/modules/auth/organizations.md` — retarget 4 owner-context links
- `docs/agents/modules/bank/ui.md` — retarget 2 owner-context links
- `docs/agents/modules/auth/user-approval.md` — retarget user-approval link
- `docs/agents/modules/auth/device-authorization.md` — retarget Auth flow prose reference
- `docs/agents/folder-structure.md` — list the new `architecture/frontend/` sub-docs
