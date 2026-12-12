# Issue: Split auth module doc into sub-docs

## Description

`docs/agents/modules/auth.md` is 405 lines long, above the 300-line limit for docs. Split it into a short index doc plus topic sub-docs under `docs/agents/modules/auth/`, following the precedent of #209 (`modules/bank/bills.md` + `modules/bank/bills/`).

Parent epic: #262.

## Problem

The auth module doc exceeds the 300-line limit. One file covers routes, entities, the JWT/refresh-token flow, the device-authorization flow, admin authorization, domain events and testing, which makes it harder to navigate and to load selectively.

## Expected Behavior

- `docs/agents/modules/auth.md` becomes an index doc that keeps the overview, the **CSRF protection** section, the **Testing** section, and links to every sub-doc, including the existing `modules/auth/organizations.md` and `modules/auth/user-approval.md`.
- New sub-docs under `docs/agents/modules/auth/`:
  - `routes.md`: the whole `## Routes` section, including its *Admin tool routes (`AdminController`)* and *Organization routes (`OrganizationController`)* subsections.
  - `entities.md`: *Entities (`auth_` table prefix)*.
  - `jwt-refresh.md`: *JWT/refresh-token flow*, including *Session-lookup gate*.
  - `device-authorization.md`: *Device-authorization flow* and all its subsections (Entity, routes, status machine, poll-token contract, enumeration safety, hardening limits).
  - `admin-and-events.md`: *Admin authorization*, the `user.registered` event and the `password-recovery.requested` event.

### Acceptance criteria

- Every resulting file (index and sub-docs) is under 300 lines.
- No content is lost: every section of the original lives in the index or in exactly one sub-doc.
- All references to moved sections are updated, with no broken links. Known references:
  - `docs/agents/architecture/security.md` links to `modules/auth.md#session-lookup-gate`; it must point to `modules/auth/jwt-refresh.md#session-lookup-gate`.
  - Plain links to `modules/auth.md` in `AGENTS.md`, `docs/agents/index.md`, `docs/agents/summary.md`, `docs/agents/folder-structure.md`, `docs/agents/flow.md`, `docs/agents/product.md`, `docs/agents/specs.md`, `docs/agents/architecture/{backend,frontend,modular-pattern,security}.md` and `docs/agents/backend/routes/auth/{device-authorization,sessions}.md` stay valid. Retarget them to a sub-doc where they are clearly about a moved topic (for example the device-authorization route doc pointing at `device-authorization.md`).
  - Doc indexes that list module docs (`docs/agents/index.md`, `docs/agents/folder-structure.md`) list the new sub-docs.
  - `.claude/agents/*` and `.github/agents/*` only reference `modules/auth/organizations.md`, which does not move; check them, no change expected.
- Docs-only change: no code changes.

## Solution

Move each section verbatim into its sub-doc, with a short heading and a back-link to the index. Replace the moved sections in `auth.md` with one-line summaries linking to the sub-docs. Then grep the repo for `modules/auth.md` (with and without anchors) and fix every reference.

### Sequencing

This should land before the split of `modules/auth/organizations.md` (306 lines, also part of #262), because both touch `modules/auth/`.

## Benefits

- Brings the auth docs within the 300-line limit.
- Agents can load only the auth topic they need.
