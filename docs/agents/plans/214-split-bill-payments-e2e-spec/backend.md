# Plan: Split bill-payments e2e spec

Issue: [214-split-bill-payments-e2e-spec.md](../../issues/214-split-bill-payments-e2e-spec.md)

## Overview

This change touches only tests and lives entirely in `backend/src/bank/tests/`:

- It creates `support/bill-payments.fixtures.ts`, which holds the builders, path builders, request wrappers and constants. Each of these reads only `app`.
- It creates `support/bill-payments.repo-queries.ts`, which holds `ledgerOf`, `recurringOf` and `billOf`. Each takes `repos` explicitly.
- It splits the spec into `bill-payments.pay.e2e-spec.ts`, `bill-payments.undo.e2e-spec.ts` and `bill-payments.history.e2e-spec.ts`.
- It deletes `bill-payments.e2e-spec.ts`.

No production code changes, and no existing support file changes.

## Context

Issue #214 comes from #211 (reduce spec file size). The issue file pins the decisions: file names, top-level titles, wrapper signatures (`app` first, then `orgId`), where each block goes, six verbatim `jest.mock` lines per spec, and `Body`/`CONTEXTS` re-exported from `support/reconciliation-e2e.ts`. Follow the issue for all of these.

The backend agent checked the issue against the code at `7fa1fe5`. Where they differ, the code wins:

- **`owner contexts` is not a second top-level describe.** It is a sibling of `describe.each(CONTEXTS)` inside `describe('bill payments (e2e)')`, lines 755–830. In the new history file it stays a sibling of `describe.each`, inside the new top-level describe.
- **None of today's helpers close over `orgId`, except the local `history`** in `bill history`, line 620. That one closes over both `orgId` and `app`. Every other helper already takes `orgId` first, so extracting a helper only means adding `app` (or `repos`) as the new first parameter.
- **`owner contexts` reads `repos` directly** (`repos.billPayments.rows.some(...)`, line 809), and so does `bill history` (`repos.accounts.delete`, around lines 696 and 716–717). The history spec needs its own `let repos`.
- **Only `bill history` calls `history()`.** `owner contexts` builds its `bill-payments.json` GET paths inline with `send`. The block still goes in the history file.
- **`ownerKeysIn` is used in `pay` (144) and `bill history` (667, 688)**, not in `owner contexts`. Import it in the pay and history files only.
- **`BOB` is used in all three specs**: pay (300), per provider bill (598), bill history (713) and owner contexts (763–764).
- **The "no `InMemoryBankRepos`, not even transitively" rule cannot hold.** Fixtures needs `send`, `createAccount`, `base` and `ALICE` from `build-bank-test-app.ts`, and that file value-imports `in-memory-bank-repos.js`. The rule to apply instead: fixtures does not import `in-memory-bank-repos.ts` **directly** and exports nothing that reads `repos`.
- **ESLint:** for `*.e2e-spec.ts`, only `max-lines` is turned off. `complexity`, `max-lines` and `max-depth` are all **warnings** everywhere, and there is no `max-params` rule. `import/order` is an **error**: keep imports alphabetised, with no blank lines between groups.

## Steps

- [01 — Record baseline test list](backend/01-record-baseline.md)
- [02 — Add support files](backend/02-add-support-files.md)
- [03 — Add pay spec](backend/03-add-pay-spec.md)
- [04 — Add undo and provider-bills spec](backend/04-add-undo-spec.md)
- [05 — Add history and owner-contexts spec, delete original, verify parity](backend/05-add-history-spec-and-delete-original.md)

## CI Checks

- `backend/`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`). Not affected: it only matches `*.integration-spec.ts`.

## Notes

- Never run `yarn` on the host. Always go through `docker-compose run ward_tests`.
- **Commit strategy:** the issue asks for a single commit that creates all five files and deletes the original, so no commit is red. Per-step commits are also acceptable: through steps 02–04 the original file still exists, so the suite stays green, with some tests temporarily duplicated. The original is deleted only in step 05, together with the last new spec. A commit that renames without moving content is not acceptable.
- Move blocks by copying them. A line in a block body may change only to pass `app` (and `repos`, for the three readers) to an extracted helper. Do not rename any `it` or inner `describe` title.
- Use `.js` extensions on relative imports, and `import type` for `INestApplication` and `InMemoryBankRepos`.
- Jest's `testRegex` (`.*\.(spec|e2e-spec)\.ts$`, rootDir `src`) picks up the new file names. `tsconfig.build.json` excludes `src/**/tests/**`, so `build` ignores them. `typecheck` covers them.
- Each spec boots its own app instead of sharing one, which adds a few seconds. This is accepted. No block depends on rows created by another block.
