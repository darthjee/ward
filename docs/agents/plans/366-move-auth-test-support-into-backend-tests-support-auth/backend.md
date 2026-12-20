# Plan: Move Auth test support into backend/tests/support/auth

Issue: [366-move-auth-test-support-into-backend-tests-support-auth.md](../../issues/366-move-auth-test-support-into-backend-tests-support-auth.md)

## Overview
Move the Auth support code from two places into `backend/tests/support/auth/`:

- the 13 files in `backend/tests/auth/support/`, and
- the 5 `*test-support.ts` files at the root of `backend/tests/auth/`.

Every move uses `git mv`, so review shows renames. The only content changes are paths and import
lines (including `import/order` reordering). No re-export files are left at the old paths. Nothing
under `backend/src/` changes, and neither do the Jest, TypeScript or ESLint settings. The work
belongs entirely to the `backend` agent.

Blocked by the Database sub-issue, which edits two Auth integration specs. Work on this branch
after that change has landed on `main`.

## Context
Epic #363 gathers all backend test support under `backend/tests/support/<module>/`. The Bank
support moves (#353 to #355) and the Core/Mail moves (#364) are already merged, so this follows
the same pattern.

Target layout:

| From | To |
|------|----|
| `backend/tests/auth/support/*.ts` (13 files, same names, except the one below) | `backend/tests/support/auth/*.ts` |
| `backend/tests/auth/support/authorization-request.service.test-support.ts` | `backend/tests/support/auth/authorization-request.service.ts` |
| `backend/tests/auth/auth.controller.e2e-test-support.ts` | `backend/tests/support/auth/auth.controller.e2e.ts` |
| `backend/tests/auth/authorization-request.controller.e2e-test-support.ts` | `backend/tests/support/auth/authorization-request.controller.e2e.ts` |
| `backend/tests/auth/organization.controller.e2e-test-support.ts` | `backend/tests/support/auth/organization.controller.e2e.ts` |
| `backend/tests/auth/owner-scoped.e2e-test-support.ts` | `backend/tests/support/auth/owner-scoped.e2e.ts` |
| `backend/tests/auth/repo-mock.test-support.ts` | `backend/tests/support/auth/repo-mock.ts` |

About 54 files under `backend/tests/auth/` mention these paths and need path updates.

Import depth changes:

- Files that leave `tests/auth/support/` keep their folder depth, so their `src/` imports do not
  change.
- The five root files go one level deeper, so `'../../src/…'` becomes `'../../../src/…'`, and
  `'./support/X.js'` becomes `'./X.js'` or `'../support/auth/X.js'` as appropriate.
- Moved files also import each other across the two old locations, for example
  `'../repo-mock.test-support.js'` becomes `'./repo-mock.js'`.

All relative imports keep the `.js` extension (`moduleResolution: NodeNext`).

## Steps

- [01 — Move the 13 tests/auth/support files](backend/01-move-support-files.md)
- [02 — Move the 5 tests/auth root support files](backend/02-move-root-support-files.md)
- [03 — Update spec and support imports to the new paths](backend/03-update-imports.md)
- [04 — Update the Auth and backend docs](backend/04-update-docs.md)

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)

Run all of these through `docker-compose`. Do not install or run `yarn` on the host.

## Notes
- Acceptance: `yarn coverage` and `yarn test:integration` must report the same suite and test
  counts as `main`, with unchanged coverage percentages. Compare against `main` before
  committing.
- Final check (step 04): search the old paths in `backend/`, `docs/agents/` (excluding `issues/`
  and `plans/`), `.claude/agents/` and `.github/agents/`. None may remain for what this issue
  moves.
- Scope note: `docs/agents/contributing.md` (lines 137 to 139) says Auth support is "still being
  moved (Epic #363)". That sentence becomes false once this issue lands. The issue does not list
  that file, so the plan updates only that sentence in step 04, and the implementer should confirm
  this is wanted. The diff otherwise stays limited to the documentation the issue lists.
- Step ordering: steps 01 and 02 must finish before step 03, since step 03 rewrites imports to
  the new paths.
