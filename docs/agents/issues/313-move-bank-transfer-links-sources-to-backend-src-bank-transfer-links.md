# Issue: Move bank transfer-links sources to backend/src/bank/transfer-links

## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **transfer-links** concern into `backend/src/bank/transfer-links/`, and its DTO into `backend/src/bank/transfer-links/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

Blocked by #312 (`reconciliations/`): the moves of #297 run one after another, because each one edits shared Bank files. The `accountant/` (#310) and `calendar/` (#311) moves are the pattern to copy; #314 (`transfers/`) comes next.

**Owner:** `backend` agent.

## Problem

The transfer-links sources sit flat in `backend/src/bank/`, while their specs are already grouped in `backend/tests/bank/transfer-links/`, so the tests do not mirror the source.

## Expected Behavior

- No `.ts` file of the transfer-links concern is left flat in `backend/src/bank/` or in `backend/src/bank/dto/`.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- Git detects all 4 moves as renames, and only import lines (paths and their order) change in the moved files. The two short files land below 90% similarity: `transfer-links.controller.ts` at about 79% and `link-transfer.dto.ts` at about 86%. The other two stay at about 90% or more.

## Solution

### Files to move (with `git mv`)

| From | To |
|---|---|
| `src/bank/transfer-links.controller.ts` | `src/bank/transfer-links/transfer-links.controller.ts` |
| `src/bank/transfer-link.writer.ts` | `src/bank/transfer-links/transfer-link.writer.ts` |
| `src/bank/counterpart-transaction.resolver.ts` | `src/bank/transfer-links/counterpart-transaction.resolver.ts` |
| `src/bank/dto/link-transfer.dto.ts` | `src/bank/transfer-links/dto/link-transfer.dto.ts` |

No spec moves: every spec in `tests/bank/transfer-links/` covers this concern, and no unit or e2e spec of a moved file sits elsewhere.

### Imports to rewrite

- Inside the moved files. The paths into `reconciliations/` are the ones left by #312.
- `src/bank/bank.module.ts` (`CounterpartTransactionResolver` and `TransferLinkWriter`) and `src/bank/bank-routes.module.ts` (`TransferLinksController`). `bank-module.loader.ts` imports none of the moved files.
- `src/bank/transfer.service.ts` (`LinkTransferDto` and `TransferLinkWriter`).
- `tests/bank/transfer-links/`: `counterpart-transaction.resolver.spec.ts`, `link-transfer-dtos.spec.ts` and `transfer-links.controller.spec.ts`.
- `tests/bank/support/build-transfer-link.ts`.
- `tests/database/integration/transfer-links.integration-spec.ts`.

No `jest.mock` path names a moved file.

### Rules

- Module-level and cross-concern files at the Bank root, the shared `entities/` folder and `dto/field-validators.ts` stay where they are.
- `transfer.service.ts` stays, although it exposes `link` and `unlink`: it belongs to `transfers/` (#314). So do the transfer helpers the writer uses (`transfer-conflicts`, `transfer-locks`, `transfer-response`, `transfer-counterpart.query`, `transfer-destination.resolver`). Cross-concern imports are allowed, because Bank is one module.
- Lazy-loading boundary: `transfer-links.controller.ts` and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- `tests/bank/support/` is not split by concern: `build-transfer-link.ts` and `transfer-links-e2e.ts` stay there.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

### Docs

No doc currently names a moved file path, so no doc change is expected; search again before opening the PR. The `docs/agents/modules/bank.md#tests` and `contributing.md` notes about the flat `src/bank/` are left for the last sub-issue of #297 (`accounts/`, #318).

## Benefits

- The transfer-links specs mirror their source, as in the rest of the project.
- The flat `src/bank/` folder shrinks, one small reviewable PR at a time.
