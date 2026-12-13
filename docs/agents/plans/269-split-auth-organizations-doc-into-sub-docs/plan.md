# Plan: Split auth organizations doc into sub-docs

Issue: [269-split-auth-organizations-doc-into-sub-docs.md](../../issues/269-split-auth-organizations-doc-into-sub-docs.md)

## Overview

Split `docs/agents/modules/auth/organizations.md` (306 lines) into a short index doc plus two
sub-docs in a sibling `organizations/` folder, following the `modules/bank/bills.md` +
`modules/bank/bills/` precedent (#209). Then repoint every link and reference that targets a
moved section. This is a docs-only change owned by the architect, with no code changes and no
specialist agent involved.

## Context

Agent docs have a 300-line limit (epic #262). The current section layout of
`docs/agents/modules/auth/organizations.md`, by line number:

| Lines | Section | Destination |
|-------|---------|-------------|
| 1–14 | Title, intro, "Related pages" | index |
| 15–27 | Summary | index |
| 28–57 | Entities (`Organization`, `OrganizationMembership`) | index |
| 58–86 | Roles | index |
| 87–108 | Membership and ownership | index |
| 109–123 | Active context | `organizations/owner-context.md` |
| 124–150 | Data ownership | index |
| 151–211 | Owner-context mechanism | `organizations/owner-context.md` |
| 212–274 | Security rules (incl. `### data-access checks for user-or-organization-owned modules` at 250) | `organizations/security.md` |
| 275–297 | Edge cases | `organizations/security.md` |
| 298–306 | Deferred | index |

Expected sizes: index about 155 lines, `owner-context.md` about 85, `security.md` about 95.
All are well under 300.

Inbound anchor links to moved sections (found by grep; every other inbound link targets
`#roles`, `#data-ownership`, `#entities` or the bare page, and all of those stay in the index):

- `docs/agents/architecture/backend.md:173` → `#owner-context-mechanism`
- `docs/agents/modules/bank.md:88` → `#owner-context-mechanism`
- `docs/agents/architecture/security.md:10` → `#security-rules`

Prose references to moved sections: `.claude/agents/data-access.md` (lines 65 and 88),
`.github/agents/data-access.agent.md` (line 65), and `.claude/agents/security.md` (line 41).

## Steps

- [01 — Create the sub-docs](plan/01-create-sub-docs.md)
- [02 — Slim the index doc](plan/02-slim-index-doc.md)
- [03 — Repoint links and doc-tree listings](plan/03-repoint-links-and-listings.md)

## Notes

- Move sections **verbatim**. The only edits allowed are relative-link depth fixes and
  same-page anchors that now cross files.
- The moved sections' own outbound links are one folder deeper. `../../architecture/...` and
  `../../backend/...` become `../../../...`, `../bank.md` becomes `../../bank.md`, and same-page
  anchors like `#roles` / `#data-ownership` become `../organizations.md#roles` and so on. A grep
  shows that the moved sections currently use no same-page `(#...)` anchors, but re-check during
  implementation.
- Heading anchors must stay identical (`#active-context`, `#owner-context-mechanism`,
  `#security-rules`, `#data-access-checks-for-user-or-organization-owned-modules`,
  `#edge-cases`) so that repointed links resolve.
- `.claude/agents/*` and `.github/agents/*` files are not owned by any specialist, so the
  architect (fallback owner) edits them. Keep the two `data-access` files in sync.
- No CI job validates docs. Verify manually with `wc -l` and a link check, as in step 03.
- The untracked `docs/agents/issues/262-split-oversized-agent-docs-into-sub-docs.md` in the
  working tree belongs to the parent epic. Leave it alone in this issue.
