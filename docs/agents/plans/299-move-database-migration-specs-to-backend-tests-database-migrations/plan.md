# Plan: Move database migration specs to backend/tests/database/migrations

Issue: [299-move-database-migration-specs-to-backend-tests-database-migrations.md](../../issues/299-move-database-migration-specs-to-backend-tests-database-migrations.md)

## Overview
Pure test-file move: the 19 migration unit specs go to `backend/tests/database/migrations/` and their
shared double goes to `backend/tests/database/support/`, with the docs updated to match. A single
agent (`backend`) owns all of it, documentation included.

See [backend.md](backend.md) for the full plan.
