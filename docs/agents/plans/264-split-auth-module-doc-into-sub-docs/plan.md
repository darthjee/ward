# Plan: Split auth module doc into sub-docs

Issue: [264-split-auth-module-doc-into-sub-docs.md](../../issues/264-split-auth-module-doc-into-sub-docs.md)

## Overview

Split `docs/agents/modules/auth.md` (405 lines, over the 300-line limit) into a short index plus
five topic sub-docs under `docs/agents/modules/auth/`, following the `modules/bank/bills.md` +
`modules/bank/bills/` precedent (#209). Then retarget every reference to the moved sections and
list the new sub-docs in the doc indexes. Docs-only: no code changes. All files live under
`docs/agents/` and `AGENTS.md`, the architect's own scope, so no specialist agent has work.

## Context

Current section layout of `docs/agents/modules/auth.md` (line numbers at planning time):

| Lines | Section | Destination |
|---|---|---|
| 1–12 | Title, overview, existing "Sub-pages" paragraph | index (`auth.md`) |
| 13–104 | `## Routes` (incl. *Admin tool routes (`AdminController`, `/admin` prefix)* and *Organization routes (`OrganizationController`)*) | `auth/routes.md` (~95 lines) |
| 105–115 | `## CSRF protection` | index |
| 116–168 | `## Entities (`auth_` table prefix)` | `auth/entities.md` (~55 lines) |
| 169–245 | `## JWT/refresh-token flow` (incl. *Session-lookup gate*) | `auth/jwt-refresh.md` (~80 lines) |
| 246–327 | `## Device-authorization flow` (Entity, routes, status machine, poll-token contract, enumeration safety, hardening limits) | `auth/device-authorization.md` (~85 lines) |
| 328–372 | `## Admin authorization`, `` ## `user.registered` event ``, `` ## `password-recovery.requested` event `` | `auth/admin-and-events.md` (~50 lines) |
| 373–405 | `## Testing` | index |

Resulting index is roughly 80 lines; every file stays well under 300.

Existing sub-pages `auth/organizations.md` (306 lines) and `auth/user-approval.md` stay where
they are; splitting `organizations.md` is a separate follow-up in epic #262 and must land after
this issue.

## Steps

- [01 — Create the five topic sub-docs](plan/01-create-sub-docs.md)
- [02 — Turn auth.md into an index](plan/02-rewrite-index.md)
- [03 — Retarget references and update doc indexes](plan/03-update-references.md)

## Notes

- **Relative links must be rewritten when moving.** `auth.md` sits in `docs/agents/modules/`;
  the sub-docs sit one level deeper. Every relative link in a moved section gains one `../`
  (for example `../backend/routes/auth.md` becomes `../../backend/routes/auth.md`,
  `../architecture/security.md#session-lookup-gate` becomes
  `../../architecture/security.md#session-lookup-gate`). Links in moved sections at planning
  time: lines 15, 41, 49, 86, 94, 124, 244, 267 of the original.
- **In-text cross-references between sections** (e.g. the device-authorization routes table's
  "Same compact-table convention as 'Routes' above") must become links to the sibling sub-doc
  (`[Routes](routes.md)`), since "above" no longer holds. Wording may change only as far as
  needed to keep such pointers correct; otherwise content moves verbatim.
- **Anchors**: keep heading text unchanged inside sub-docs so existing slugs survive
  (`#session-lookup-gate` in `jwt-refresh.md`, etc.). Each sub-doc gets a new `# Auth — <Topic>`
  title, and the moved `##` sections keep their `##` level beneath it.
- `docs/agents/backend/routes/auth/organizations.md` links to `../auth.md#gate-401`; that is
  `docs/agents/backend/routes/auth.md`, not the module doc, so it is out of scope.
- `.claude/agents/*` and `.github/agents/*` reference only `modules/auth/organizations.md`,
  which does not move: verified at planning time, no change expected; re-grep during step 03.
- No CI job checks docs; verify the 300-line limit with `wc -l` and broken links with grep
  (step 03).
