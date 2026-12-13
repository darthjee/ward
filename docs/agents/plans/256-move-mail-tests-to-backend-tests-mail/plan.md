# Plan: Move mail tests to backend/tests/mail

Issue: [256-move-mail-tests-to-backend-tests-mail.md](../../issues/256-move-mail-tests-to-backend-tests-mail.md)

## Overview
Part of Epic #253. Relocate the 18 files under `backend/src/mail/tests/` (7 specs, 2 support
files, 9 fixtures) to `backend/tests/mail/` with `git mv`, rewrite their imports into `src/` as
plain relative `.js` imports, repoint the one `__dirname` path that reaches the production
templates, and update the docs that reference the old paths. No Jest/tsconfig/ESLint/infra
change is needed: #254 already made the tooling pick up `backend/tests/**`.

See [backend.md](backend.md) for the full plan.
