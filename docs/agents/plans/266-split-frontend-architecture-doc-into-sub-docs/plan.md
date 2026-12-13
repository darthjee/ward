# Plan: Split frontend architecture doc into sub-docs

Issue: [266-split-frontend-architecture-doc-into-sub-docs.md](../../issues/266-split-frontend-architecture-doc-into-sub-docs.md)

## Overview

Split `docs/agents/architecture/frontend.md` (365 lines) into a short index plus four topic
sub-docs under a new `docs/agents/architecture/frontend/` folder, then retarget every link and
prose reference that pointed at a moved section. Docs-only, owned by the architect; no code,
no specialist agent work.

## Context

The doc exceeds the 300-line docs limit. Precedent: #209 (`modules/bank/bills.md` +
`modules/bank/bills/`) and the recent #263/#264/#265 splits. Current section map of
`architecture/frontend.md`:

| Lines | Section | Destination |
|---|---|---|
| 1-7 | Intro | index |
| 8-18 | Stack | index |
| 19-86 | Directory layout (current) | index |
| 87-169 | Auth flow (+ "Login modal") | `frontend/auth-flow.md` |
| 170-181 | Display locale | index |
| 182-228 | User approval | `frontend/user-approval.md` |
| 229-323 | Owner context (organizations) (+ "Permissions (organization roles)") | `frontend/owner-context.md` |
| 324-357 | API errors | `frontend/api-errors.md` |
| 358-365 | No Vite proxy to the backend | index |

## Steps

- [01 — Create the four sub-docs](plan/01-create-sub-docs.md)
- [02 — Slim the index doc](plan/02-slim-index.md)
- [03 — Retarget external references](plan/03-retarget-references.md)
- [04 — Verify sizes and links](plan/04-verify.md)

## Notes

- Docs-only: no CI job covers `docs/agents/`, so verification is the manual/scripted check in
  step 04. No `docker-compose` tooling is needed.
- Move text verbatim; only edit link targets and the "see X below/above" cross-references
  that now point to another file. Do not rewrite content.
- Heading anchors must stay stable: keep `## Owner context (organizations)` and
  `### Permissions (organization roles)` headings unchanged in `owner-context.md` so the
  `#permissions-organization-roles` anchor keeps working (both inside the file and from
  `specs.md`).
- `.claude/agents/*` and `.github/agents/*` contain no reference to `architecture/frontend.md`
  (checked); `.github/skills/plan-issue.md` only mentions `frontend.md` as an example plan
  filename, unrelated.
