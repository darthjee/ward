# Backend Plan: Split oversized auth specs

Main plan: [plan.md](plan.md)

## Overview
Part of epic #232. Split each of the five auth specs listed in the issue into smaller,
behavior-focused files of at most 300 lines, using the existing dotted naming
(`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`). Shared setup moves into **new** files in
`backend/src/auth/tests/support/`. Test content is moved, not rewritten. No production class is
split: none of these specs is large because the class under test does too much.

## Context
- `backend/eslint.config.mjs` turns `max-lines` off for specs today; a later #232 sub-issue
  re-enables it at 300 lines, so these files must be brought under the limit first.
- Support files are not specs, so `max-lines: 300` already applies to them.
- Existing support files (`auth-requests.ts`, `auth-service-setup.ts`, `build-auth-test-app.ts`,
  `error-body.ts`, `in-memory-repo.ts`, `in-memory-organization-repos.ts`,
  `in-memory-session-lookup.ts`) may be reused and only edited additively. Other #232 sub-issues
  run in parallel, so prefer new files over editing shared ones.
- Follow the bank precedents (commits 6e90c5f, 2fdf8a6, f7157a5, 15566be): each new support file
  starts with a short comment naming the specs that share it, and every export has JSDoc with
  typed `@param`/`@returns`. `support/auth-service-setup.ts` (`setupAuthService`) is the model for
  the new `*-service-setup.ts` files.
- Keep the outer `describe` names identical in every split file (e.g. `AdminService`,
  `AccountService > updateAccount`, `AuthController (e2e)`), so test names in reports don't change.

### Baseline test counts (runtime, measured before the split)

| File | Static `it(` | Runtime tests |
|---|---|---|
| `admin.service.spec.ts` | 31 | 41 |
| `account.service.spec.ts` | 28 | 33 |
| `password-reset.service.spec.ts` | 28 | 31 |
| `admin.controller.review.e2e-spec.ts` | 20 | 31 |
| `auth.controller.refresh-logout.e2e-spec.ts` | 22 | 22 |
| **Total** | | **158** |

Running the original five files together gives 5 suites / 158 tests. After the split, running all
resulting files together must still give 158 tests.

## Steps

- [01 — Split admin.service.spec.ts](backend/01-split-admin-service-spec.md)
- [02 — Split account.service.spec.ts](backend/02-split-account-service-spec.md)
- [03 — Split password-reset.service.spec.ts](backend/03-split-password-reset-service-spec.md)
- [04 — Split admin.controller.review.e2e-spec.ts](backend/04-split-admin-review-e2e-spec.md)
- [05 — Split auth.controller.refresh-logout.e2e-spec.ts](backend/05-split-refresh-logout-e2e-spec.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`; one Jest
  config covers both `*.spec.ts` and `*.e2e-spec.ts`)
- Subset check: `docker-compose run --rm ward_tests yarn jest src/auth/tests/<files>…`

## Notes
- Verify with `wc -l` that every touched spec and every new support file is ≤ 300 lines.
- Compare the total test count (158) before and after; explain any difference in the PR.
  Coverage must not drop.
- `ward_tests` depends on `ward_mysql`; if port 3306 is already taken by another worktree's
  container, `docker-compose run` fails with "port is already allocated". Stop the clashing
  container or retry, never run yarn on the host.
- Do not use the name `auth.controller.user-status.e2e-spec.ts`: it already exists.
- `account.service.spec.ts` uses its own local repo mock (`save` echoes the entity, `update`
  resolves `{ affected: 1 }`), which differs from `tests/repo-mock.test-support.ts`; keep that
  behavior in the new support file rather than switching mocks.
