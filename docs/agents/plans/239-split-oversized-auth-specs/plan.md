# Plan: Split oversized auth specs

Issue: [239-split-oversized-auth-specs.md](../../issues/239-split-oversized-auth-specs.md)

## Overview
Bring the five oversized auth module specs under 300 lines each by splitting them by behavior
under test and extracting shared setup into new, domain-named support files in
`backend/src/auth/tests/support/`. No production code or tested behavior changes. Backend-only.

See [backend.md](backend.md) for the full plan.
