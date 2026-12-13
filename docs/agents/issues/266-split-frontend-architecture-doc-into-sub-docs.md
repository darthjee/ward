# Issue: Split frontend architecture doc into sub-docs

## Description

`docs/agents/architecture/frontend.md` is 365 lines long, above the 300-line limit for docs. Split it into a short index doc plus a sibling folder of topic sub-docs, following the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`).

Parent epic: #262.

## Problem

The frontend architecture doc mixes stack/layout overview with several feature-specific topics (auth flow, user approval, owner context, API errors), making it exceed the 300-line limit and harder for agents to load only the relevant part.

## Expected Behavior

- Every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc.
- All references to moved sections are updated, with no broken links or anchors.
- Docs-only change: no code changes.

## Solution

Create `docs/agents/architecture/frontend/` with:

- `auth-flow.md` — "Auth flow", including its "Login modal" subsection (~83 lines).
- `user-approval.md` — "User approval" (~47 lines).
- `owner-context.md` — "Owner context (organizations)", including its "Permissions (organization roles)" subsection (~95 lines).
- `api-errors.md` — "API errors" (~34 lines).

The index `architecture/frontend.md` keeps the intro, "Stack", "Directory layout (current)", "Display locale" and "No Vite proxy to the backend", plus a list of links to the four sub-docs (~120 lines).

References to update (anchors that point to moved sections must be retargeted to the new sub-doc):

- `docs/agents/specs.md` — `architecture/frontend.md#permissions-organization-roles` → `architecture/frontend/owner-context.md#permissions-organization-roles`.
- `docs/agents/modules/auth/organizations.md` — four `#owner-context-organizations` links → `owner-context.md`.
- `docs/agents/modules/bank/ui.md` — two `#owner-context-organizations` links → `owner-context.md`.
- `docs/agents/modules/auth/user-approval.md` — `#user-approval` link → `user-approval.md`.
- `docs/agents/modules/auth/device-authorization.md` — prose reference to the "Auth flow" section → `architecture/frontend/auth-flow.md`.
- `docs/agents/folder-structure.md` — mention the new `architecture/frontend/` folder.
- Links to the plain `architecture/frontend.md` (`AGENTS.md`, `docs/agents/architecture.md`, `contributing.md`, `infra.md`) stay valid; review them and any `.claude/agents/*` / `.github/agents/*` mentions for accuracy.
- Relative links inside the moved sections must be fixed for their new, one-level-deeper location.

## Benefits

- Brings the doc under the 300-line limit.
- Agents can load only the frontend topic they need, reducing context size.
- Consistent with the split pattern already used elsewhere in the docs.
