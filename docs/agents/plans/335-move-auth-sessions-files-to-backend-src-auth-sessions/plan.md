# Plan: Move auth sessions files to backend/src/auth/sessions

Issue: [335-move-auth-sessions-files-to-backend-src-auth-sessions.md](../../issues/335-move-auth-sessions-files-to-backend-src-auth-sessions.md)

## Overview
Move the three sessions services and their eight specs into `backend/src/auth/sessions/` and
`backend/tests/auth/sessions/`, fix every import and comment that names the old paths, and close
the Epic #298 docs. Pure move: no behaviour, route, schema or event change.

See [backend.md](backend.md) for the full plan.
