# Plan: Split oversized mail specs

Issue: [240-split-oversized-mail-specs.md](../../issues/240-split-oversized-mail-specs.md)

## Overview
Split `backend/src/mail/tests/mail.service.spec.ts` (346 lines, 28 tests) into three specs by behavior under test, backed by two new support files in `backend/src/mail/tests/support/`, so every file is under 300 lines with the same 28 tests and no coverage drop.

See [backend.md](backend.md) for the full plan.
