# Backend Plan: Move auth sessions files to backend/src/auth/sessions

Main plan: [plan.md](plan.md)

## Overview
Last of the six moves of Epic #298. `git mv` three services and eight specs, rewrite the broken
relative imports, then update the docs. The **backend** agent owns everything here, including the
docs under `docs/agents/`.

## Context
The other five concerns (`account`, `admin`, `device-authorization`, `organizations`,
`password-recovery`) are already in sub-folders, so follow their layout. `auth.module.ts`,
`auth.controller.ts`, `auth.service.ts`, `auth-response.ts`, `entities/` and the root `dto/` stay
where they are.

**Before step 1**, record the baseline suite and test counts of `yarn coverage` (plus the coverage
percentages) and `yarn test:integration`; the PR must show both before and after.

## Steps

- [01 — Move the sessions services](backend/01-move-sessions-services.md)
- [02 — Move the sessions specs](backend/02-move-sessions-specs.md)
- [03 — Update the docs and close the Epic's docs](backend/03-update-docs.md)

## CI Checks
Run from the repository root, always through `docker-compose`, never on the host:

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- The move is only complete when all three steps are in: after step 1 alone, the specs do not
  compile. Run the full checks after step 2.
- `import/order` is enforced, so changed specifiers may need reordering. `yarn lint_fix` handles
  it; check that its diff touches only import lines of the affected files.
- No config changes: `jest.config.mjs`, `jest.integration.config.mjs`, `tsconfig.json`,
  `.codacy.yml` and `.circleci/config.yml` name none of the moved files.
- #340 reported `beforeEach` timeouts in heavy e2e suites under local load, before and after its
  move. If they recur, rerun the affected suites alone with fewer workers and say so in the PR.
- Final checks: `git diff -M --stat origin/main` shows every move as a rename (aim for ≥ 90%
  similarity); `backend/tests/auth/integration/` no longer exists; and this search returns only
  the kerghan URL in `session.service.ts`:
  `grep -rnE "auth/(token|session|session-status)\.service|auth/integration" backend/src backend/tests docs/agents AGENTS.md --exclude-dir=issues --exclude-dir=plans`
