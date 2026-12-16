# Plan: Move auth organizations files to backend/src/auth/organizations

Issue: [330-move-auth-organizations-files-to-backend-src-auth-organizations.md](../../issues/330-move-auth-organizations-files-to-backend-src-auth-organizations.md)

## Overview
Move the organizations concern of the auth module into `backend/src/auth/organizations/` and its specs into `backend/tests/auth/organizations/`, rewriting only relative imports and documentation paths. Pure move: no behaviour, API, schema or event change.

See [backend.md](backend.md) for the full plan.
