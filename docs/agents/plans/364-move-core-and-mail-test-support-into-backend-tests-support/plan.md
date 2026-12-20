# Plan: Move Core and Mail test support into backend/tests/support

Issue: [364-move-core-and-mail-test-support-into-backend-tests-support.md](../../issues/364-move-core-and-mail-test-support-into-backend-tests-support.md)

## Overview
Move the four Core and Mail test support files into `backend/tests/support/<module>/`, rewrite the seven specs that import them, and document the convention the other sub-issues of Epic #363 will follow. Pure move: no test content, behaviour or configuration change.

## Agents involved

- [backend](backend.md) — the moves and import rewrites in `backend/tests/`
- [architect](architect.md) — `docs/agents/` and the two backend agent files

## Shared contracts

The final paths, used by the imports and by the documentation:

| From (`backend/`) | To (`backend/`) |
|---|---|
| `tests/core/support/console-spies.test-support.ts` | `tests/support/core/console-spies.ts` |
| `tests/core/support/route-discovery.ts` | `tests/support/core/route-discovery.ts` |
| `tests/mail/support/mail-service-setup.ts` | `tests/support/mail/mail-service-setup.ts` |
| `tests/mail/support/mail.fixtures.ts` | `tests/support/mail/mail.fixtures.ts` |

**Commit order.** Both agents share one working tree, and `git mv` stages its changes at once. The architect commits only after the backend commit is on the branch, so neither commit picks up the other's files.
