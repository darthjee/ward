# Plan: Move auth account files to backend/src/auth/account

Issue: [333-move-auth-account-files-to-backend-src-auth-account.md](../../issues/333-move-auth-account-files-to-backend-src-auth-account.md)

## Overview
Pure move/refactor (sub-issue 4 of 6 of Epic #298): `git mv` the auth account source files into
`backend/src/auth/account/` (DTO into `account/dto/`) and their specs into
`backend/tests/auth/account/`, rewrite the relative imports this breaks, and update the one doc
path that names a moved file. No behaviour, route, schema, event or migration change.

See [backend.md](backend.md) for the full plan.
