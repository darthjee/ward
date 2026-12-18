# Plan: Move auth password-recovery files to backend/src/auth/password-recovery

Issue: [334-move-auth-password-recovery-files-to-backend-src-auth-password-recovery.md](../../issues/334-move-auth-password-recovery-files-to-backend-src-auth-password-recovery.md)

## Overview
Move the password-recovery service, DTOs, event and listener into `backend/src/auth/password-recovery/`, and their four specs into `backend/tests/auth/password-recovery/`. Then fix the imports, `.codacy.yml` and the docs that name the old paths. Pure move, no behaviour change.

See [backend.md](backend.md) for the full plan.
