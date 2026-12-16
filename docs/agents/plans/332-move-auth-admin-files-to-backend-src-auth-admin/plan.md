# Plan: Move auth admin files to backend/src/auth/admin

Issue: [332-move-auth-admin-files-to-backend-src-auth-admin.md](../../issues/332-move-auth-admin-files-to-backend-src-auth-admin.md)

## Overview

Move the auth **admin** concern (controller, service, two DTOs) into `backend/src/auth/admin/` and its seven specs into `backend/tests/auth/admin/`, rewrite the relative imports this breaks, and update the docs paths. Pure move: no behaviour change.

See [backend.md](backend.md) for the full plan.
