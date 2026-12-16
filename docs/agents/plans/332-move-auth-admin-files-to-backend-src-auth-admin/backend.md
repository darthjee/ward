# Backend Plan: Move auth admin files to backend/src/auth/admin

Main plan: [plan.md](plan.md)

## Overview

`git mv` 4 source files and 7 specs into `admin/` sub-folders, fix relative imports, update two docs pages. Same shape as #330 (organizations) and #331 (device-authorization).

## Context

Sub-issue 3 of 6 of Epic #298; #331 is merged, and this blocks #333 (account). No behaviour, API, route, schema, event or migration change. Files are not renamed, split or merged.

## Steps

- [01 — Move the source files](backend/01-move-source-files.md)
- [02 — Move the specs](backend/02-move-specs.md)
- [03 — Update the docs paths](backend/03-update-docs.md)

## CI Checks

Run everything through Docker, never on the host: `docker-compose run --rm ward_tests <command>`.

- `backend`: `yarn coverage` (CI job: `backend_tests`)
- `backend`: `yarn test:integration` (CI job: `backend_integration`)
- `backend`: `yarn lint` (CI job: `backend_checks`)
- `backend`: `yarn build` (CI job: `backend_build`)
- `backend`: `yarn typecheck` (CI job: `backend_typecheck`)

## Notes

- **Baseline first**: before moving anything, run `yarn coverage` and `yarn test:integration` and record suite counts, test counts and coverage percentages. Run both again at the end: counts must be equal and coverage must not drop. The PR records both sets. After #331 they were 266 suites / 4793 tests (unit/e2e), 31 / 207 (integration), coverage 98.71 / 97.16 / 98.2 / 98.99; measure again rather than rely on these.
- #331 saw a few timeout flakes under load in the baseline run; rerun before treating a timeout as a regression.
- `import/order` is alphabetized, so changed paths may need reordering: `yarn lint_fix`, then check that only import lines changed.
- Check renames with `git diff -M --stat origin/main`. Aim for similarity of at least 90%; the two 13-line DTOs may fall below that.
- Stay put: `dto/user-field-changes.dto.ts`, `user-update.service.ts`, `assert-any-field-present.ts`, `entities/`, all of `tests/auth/support/`, `auth.controller.e2e-test-support.ts`, and `src/core/auth/`. `.codacy.yml`, `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- If a file turns out to have a clearly better owner it may go elsewhere, provided the PR records it.
