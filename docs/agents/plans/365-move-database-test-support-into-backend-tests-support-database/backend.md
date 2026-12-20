# Plan: Move Database test support into backend/tests/support/database

Issue: [365_move-database-test-support-into-backend-tests-support-database.md](../issues/365-move-database-test-support-into-backend-tests-support-database.md)

## Overview
Relocate the Database test support files (the fake query runner and the MySQL-backed integration harness) from `backend/tests/database/` into `backend/tests/support/database/`, following the convention set by #364 (Core and Mail). This is a rename-and-path-update change only: no file content changes beyond import paths, and no re-export files are left at the old locations.

## Context
Part of Epic #363. The MySQL harness is shared by Database, Auth and Bank specs. Merge this before the Auth and Bank sub-issues, since it edits 15 of their integration specs.

Spec: none.

## Steps

- [01 — Move the six support files with git mv](backend/01-move-support-files.md)
- [02 — Update relative imports inside the moved files](backend/02-update-moved-file-imports.md)
- [03 — Update Database importers (integration and migration specs)](backend/03-update-database-importers.md)
- [04 — Update external importers in Auth and Bank](backend/04-update-external-importers.md)
- [05 — Update documentation and the Jest config comment](backend/05-update-docs-and-comments.md)

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: backend coverage)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: backend integration)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: backend lint)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: backend typecheck)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: backend build)

## Notes
- The issue's importer list is incomplete. It names "the specs in `tests/database/`", but the real set is 16 integration specs under `tests/database/integration/` and 19 migration specs under `tests/database/migrations/` (which import `../support/fake-query-runner.js`). Step 03 covers all of them.
- The issue says `schema-inspection.ts` has `'../../../src/…'` imports. It does not: its only import is `import type { DataSource } from 'typeorm'`. Only its own path changes for that file.
- `test-data-source.ts` has 46 `'../../../src/…'` imports (lines 3 to 48). Each becomes `'../../../../src/…'` because the file goes one level deeper. Its `MIGRATIONS` list has 29 entries matching the 29 migrations on disk. If a migration is merged before the move, keep its entry.
- The issue's "Documentation" list is incomplete. `docs/agents/architecture/backend.md` lines 302 to 310 also describe `tests/database/support/`, and `docs/agents/contributing.md` lines 138 to 139 say Database support "stays in `tests/<module>/`" until the epic finishes. Step 05 updates both. `docs/agents/folder-structure.md` may also need checking, as #364 touched it.
- Relative depth of the 15 external specs does not change: `tests/support/database/integration/` is the same depth as `tests/database/integration/`. Only the path segment changes. The 16 specs inside `tests/database/integration/` and the 19 migration specs do change (they now reach `../../support/database/…`).
- Use `git mv` for every move so review shows renames. Do not change `backend/src/` or the Jest, TypeScript or ESLint settings.
- Finish by searching `backend/`, `docs/agents/` (excluding `issues/` and `plans/`), `.claude/agents/` and `.github/agents/` for the old paths. None may remain.
