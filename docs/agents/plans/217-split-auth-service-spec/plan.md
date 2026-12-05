# Plan: Split auth service spec

Issue: [217-split-auth-service-spec.md](../../issues/217-split-auth-service-spec.md)

## Overview
Split `backend/src/auth/tests/auth.service.spec.ts` (611 lines, 47 runtime tests) into three unit
specs along existing `describe` boundaries (`login-register`, `refresh-logout`, `recovery`), with
the shared `AuthService` doubles moved into a new
`backend/src/auth/tests/support/auth-service-setup.ts`. Test-only change, owned by the backend
agent.

See [backend.md](backend.md) for the full plan.
