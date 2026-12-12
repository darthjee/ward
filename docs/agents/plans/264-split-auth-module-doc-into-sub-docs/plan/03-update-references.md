# Retarget references and update doc indexes

Fix every reference to the moved sections and list the new sub-docs. References found at
planning time:

**Anchor link (must change):**

- `docs/agents/architecture/security.md:132` — `../modules/auth.md#session-lookup-gate` →
  `../modules/auth/jwt-refresh.md#session-lookup-gate`.

**Section-specific references (retarget to the sub-doc):**

- `docs/agents/architecture/backend.md:73` — "`modules/auth.md`'s 'Entities' section" →
  `docs/agents/modules/auth/entities.md`.
- `docs/agents/architecture/backend.md:167` — "'Admin authorization' section" →
  `docs/agents/modules/auth/admin-and-events.md`.
- `docs/agents/architecture/frontend.md:101` — "'Device-authorization flow' section" →
  `docs/agents/modules/auth/device-authorization.md`.
- `docs/agents/architecture/frontend.md:108` — "JWT/refresh-token flow" →
  `docs/agents/modules/auth/jwt-refresh.md`.
- `docs/agents/backend/routes/auth/device-authorization.md:19` → `docs/agents/modules/auth/device-authorization.md`.
- `docs/agents/backend/routes/auth/sessions.md:61` → `docs/agents/modules/auth/jwt-refresh.md`.
- `docs/agents/modules/auth/user-approval.md:15-16` — the "[Auth module](../auth.md) — entities
  …, the JWT/refresh-token flow and the session-lookup gate" bullet: split it into links to the
  sibling pages `entities.md` and `jwt-refresh.md#session-lookup-gate` (both in the same
  folder, so no `../`), and keep the `../auth.md` back-link on line 5.

**Generic references (stay on `modules/auth.md`, still valid — check only):**

- `AGENTS.md:36` (also mention the new sub-pages alongside Organizations, e.g. "with its
  `modules/auth/` concern pages", mirroring the Bank wording).
- `docs/agents/architecture/backend.md:5,49`, `docs/agents/architecture/frontend.md:90,157`,
  `docs/agents/architecture/modular-pattern.md:5`, `docs/agents/architecture/security.md:5`,
  `docs/agents/flow.md:19`, `docs/agents/product.md:23,38`, `docs/agents/specs.md:154`,
  `docs/agents/modules/auth/organizations.md:5`.
- `docs/agents/summary.md:26-28` — keep the Auth entry and add sub-entries for the five new
  sub-docs (next to the existing User approval / Organizations entries).

**Doc indexes:**

- `docs/agents/index.md` (lines 14–16) — nest the five new sub-docs plus the existing User
  approval and Organizations under Auth, mirroring how Bank's pages are nested.
- `docs/agents/folder-structure.md:86` — extend `auth.md (+ auth/user-approval.md,
  auth/organizations.md)` to list `auth/routes.md`, `auth/entities.md`, `auth/jwt-refresh.md`,
  `auth/device-authorization.md`, `auth/admin-and-events.md`.

**Verification:**

- `grep -rn 'modules/auth\.md#\|\.\./auth\.md#' docs AGENTS.md README.md .claude .github`
  (excluding `docs/agents/plans` and `docs/agents/issues`) returns no anchor pointing at a
  section that left `auth.md` (only `#csrf-protection`/`#testing`/`#parts` may remain).
- `grep -rn 'modules/auth' .claude .github` still only lists `modules/auth/organizations.md`
  (no change expected).
- Every relative link in the new and edited files resolves to an existing file (check the
  sub-docs' `../../` links especially).
- `wc -l docs/agents/modules/auth.md docs/agents/modules/auth/*.md` — all under 300 except the
  pre-existing `organizations.md` (306), which is out of scope (follow-up in #262).

## Files to Change

- `docs/agents/architecture/security.md` — retarget the Session-lookup gate anchor.
- `docs/agents/architecture/backend.md` — retarget Entities and Admin authorization mentions.
- `docs/agents/architecture/frontend.md` — retarget Device-authorization and JWT mentions.
- `docs/agents/backend/routes/auth/device-authorization.md` — point at `modules/auth/device-authorization.md`.
- `docs/agents/backend/routes/auth/sessions.md` — point at `modules/auth/jwt-refresh.md`.
- `docs/agents/modules/auth/user-approval.md` — point the related-pages bullet at `entities.md` / `jwt-refresh.md`.
- `docs/agents/index.md` — list the new sub-docs.
- `docs/agents/folder-structure.md` — list the new sub-docs.
- `docs/agents/summary.md` — add sub-entries for the new sub-docs.
- `AGENTS.md` — mention the auth concern pages.
