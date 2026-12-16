# Plan: Move auth device-authorization files to backend/src/auth/device-authorization

Issue: [331-move-auth-device-authorization-files-to-backend-src-auth-device-authorization.md](../../issues/331-move-auth-device-authorization-files-to-backend-src-auth-device-authorization.md)

## Overview
Move the device-authorization concern of the auth module into `backend/src/auth/device-authorization/` and its specs into `backend/tests/auth/device-authorization/`, rewriting only relative imports, the exact paths in `.codacy.yml` and documentation paths. Pure move: no behaviour, API, schema or event change.

See [backend.md](backend.md) for the full plan.
