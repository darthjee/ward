# Plan: Remove old issue references: auth docs

Issue: [196-remove-old-issue-references-auth-docs.md](../../issues/196-remove-old-issue-references-auth-docs.md)

## Overview
Remove the issue, commit and other-repository attribution from three auth documentation pages,
keeping every live fact and every link to open planned work. Documentation only, owned entirely
by the `architect` agent.

## Context
Sub-issue of epic #192. `docs/agents/` should describe the current system, not the sequence of
issues that produced it. In these files history and open planned work share paragraphs, so the
scope boundary matters:

- **Remove** links and plain `#N` text for #26, #28, #40, #46, #47, #81, #143, #144, the Kerghan
  issues and commits, and the Citadel epic.
- **Keep unchanged** the 14 link occurrences to the open epics #82 (3), #83 (3), #84 (2),
  #93 (2), #94 (2) and #95 (2) in `organizations.md`.

## Steps

- [01 — Clean up organizations.md](plan/01-clean-organizations.md)
- [02 — Clean up user-approval.md](plan/02-clean-user-approval.md)
- [03 — Clean up admin.md and verify](plan/03-clean-admin-and-verify.md)

## Notes
- No source, test, migration or configuration change. No CircleCI job covers documentation
  content, so the manual checklist in step 03 is the only gate.
- `AGENTS.md` is not edited, so its `_Last updated_` line is not bumped.
- No environment variable changes, so the PR needs no "Environment Variables & Settings" section.
- Commit granularity (per `contributing.md`): one commit for the `organizations.md` opening and
  the `#28` / `#40` parenthetical, one for deleting `## Differences from the original spec`, one
  or two for `user-approval.md`, one for `admin.md`. The rescue of the three refresh-token facts
  must not land after the deletion of `## Reference`.
- The PR description must list the removed links and state that each removed sentence was either
  empty or preserved: role enforcement (`## Summary` and `## Roles`), the three refresh-token
  facts and the `userId` assertion.
- "There is no default user" is kept as the issue words it. `modules/auth.md` documents a `demo`
  user seeded outside production, so a reviewer may read the statement as production-only. Do not
  expand it in this issue (no new rationale or facts).
- Other pages have their own `## Differences from the original spec` sections (under
  `modules/bank/`). They are out of scope and links to them must stay.
