# Plan: Split auth routes docs

Issue: [207-split-auth-routes-docs.md](../../issues/207-split-auth-routes-docs.md)

## Overview

Split `docs/agents/backend/routes/auth.md` (415 lines, 18 endpoints, three controllers) into an
index plus five per-flow parts under `docs/agents/backend/routes/auth/` (`sessions.md`,
`password-recovery.md`, `device-authorization.md`, `account.md`, `organizations.md`). The move
is a pure move — no route text rewritten, no rule dropped — plus one separately committed
correction: the introduction gains the authenticated `GET /auth/account.json`. The hub
`docs/agents/backend/routes.md` gets the five part links and a splitting rule that allows a
split by flow, and the six inbound anchored links are repointed to the part that now holds
their anchor.

Documentation-only, entirely inside `docs/agents/`, so no specialist agent has work: the
architect does it directly (Case A1).

## Context

- `AuthController` owns 9 of the 18 endpoints, so a per-controller split (the rule #205 wrote
  into `routes.md`) would leave an oversized part; the split is by flow instead.
- Current layout of `auth.md` (line numbers at plan time, used as the move map):

  | Lines | Section | Destination |
  |---|---|---|
  | 1-18 | Title + introduction | stays in `auth.md` (index) |
  | 20 | `## Endpoints` heading | dropped |
  | 22-121 | login, register, refresh, logoff, status | `auth/sessions.md` |
  | 122-151 | recover, reset-password | `auth/password-recovery.md` |
  | 152-225 | five device-authorization routes | `auth/device-authorization.md` |
  | 226-249 | `## Organization routes` intro + bullet list | `auth/organizations.md` (part intro, heading dropped) |
  | 250-305 | four `/orgs` routes | `auth/organizations.md` |
  | 306 | `## Account routes` heading | dropped |
  | 308-328 | `GET` / `PATCH /auth/account.json` | `auth/account.md` |
  | 329-372 | `## Shared behavior` (`### Gate 401`, `### Error codes`, `### Cache policy`) | stays in index |
  | 374-389 | `## Access token cookie` | stays in index |
  | 391-415 | `## Source files` | stays in index |

- Links inside the moved sections (all need a depth fix): line 230
  `../../modules/auth/organizations.md`, line 232 `#gate-401`, line 244
  `../../modules/auth/organizations.md#roles`. The endpoint sections themselves carry no
  markdown links. Index-resident links (`admin.md`, `../../architecture/caching.md`) are
  untouched.
- Inbound anchored links (verified with grep): `backend/routes/admin.md:109`,
  `modules/auth/organizations.md:9` and `:72`, `modules/auth.md:94`, `specs.md:75` and `:79`.
  Plain links (`modules/auth.md`, `modules/auth/user-approval.md`, `summary.md:48`,
  `index.md:27`, `routes.md:6`) keep landing on the index and are not changed.
- The precedent is #205 (`bank.md` + `bank/<part>.md`); each bank part opens with
  `# Routes — Bank → <Part>` and a back-link line to the index. The auth parts follow the same
  shape.

## Steps

- [01 — Record the inventory before the split](plan/01-inventory-before.md)
- [02 — Create the five parts](plan/02-create-parts.md)
- [03 — Rewrite auth.md as the index](plan/03-rewrite-index.md)
- [04 — Update the routes hub](plan/04-update-routes-hub.md)
- [05 — Repoint inbound anchored links](plan/05-repoint-inbound-links.md)
- [06 — Introduction correction (separate commit)](plan/06-introduction-correction.md)
- [07 — Verify](plan/07-verify.md)

## CI Checks

No CI job covers `docs/agents/` (CircleCI runs backend/frontend/proxy tests and lint only), so
verification is the manual checklist in step 07.

## Notes

- Commit order: steps 02-05 form the pure-move commit; step 06 is its own commit, so the
  introduction correction is the only non-move hunk and is reviewable on its own. The PR
  description records it as a separate item and carries the before/after inventories.
- Stale positional wording travels unchanged with the pure move and becomes slightly wrong:
  `auth.md` line 4/9 "the classic routes below" / "device-authorization routes below", line 363
  "All the routes above are", and the device-authorization poll section (line 182) "see "Access
  token cookie" below". Rewriting them would break the pure-move rule, so they are kept
  verbatim and listed in the PR description as a known follow-up (natural fit: the module-page
  pruning change the issue already defers, or the link/anchor-check follow-up).
- `summary.md:48` says "auth.md, with the organization routes" — still true (the index links the
  organizations part); not changed.
- `docs/agents/index.md` is not changed: it already lists `backend/routes/auth.md` and, per the
  issue, does not list the parts.
- The untracked `docs/agents/issues/85-reconciliation.md` in the working tree is unrelated to
  this issue; do not stage it.
