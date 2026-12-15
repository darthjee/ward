# Plan: Move bank accounts sources to backend/src/bank/accounts

Issue: [318-move-bank-accounts-sources-to-backend-src-bank-accounts.md](../../issues/318-move-bank-accounts-sources-to-backend-src-bank-accounts.md)

## Overview
A pure move with `git mv`, done in one pass: sources and DTOs first, then specs, then docs, then a full comparison against a baseline taken before the move.

## Context
- This is the last of the nine moves of Epic #297. #316 (`provider-bills/`) is the closest example: commit `a9aeef0`.
- **Precondition:** #317 (`bills/`) must be merged. Check that `backend/src/bank/bills/bill.service.ts` exists and that no `bill*.ts` or `payment-*.ts` is left at the Bank root. If not, stop: this plan's end state (root `dto/` holding only `field-validators.ts`) cannot be reached.
- The importer lists in the steps were taken on `main` at `a9aeef0`, before #317. Bill files are listed at their post-#317 location, `bills/`. Treat the lists as a guide, and the search and `yarn typecheck` as the authority.
- All commands run through Docker, never on the host.

## Steps

- [01 — Move the sources and DTOs](backend/01-move-sources-and-dtos.md)
- [02 — Update, split and move the specs](backend/02-update-specs.md)
- [03 — Update the docs](backend/03-update-docs.md)
- [04 — Verify against the baseline](backend/04-verify.md)

## CI Checks
Run from the repo root, each prefixed with `docker-compose run --rm ward_tests`:

- `backend`: `yarn coverage` (CI job: `backend_tests`)
- `backend`: `yarn lint` (CI job: `backend_checks`)
- `backend`: `yarn build` (CI job: `backend_build`)
- `backend`: `yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `yarn test:integration` (CI job: `backend_integration`)

## Notes
- `src/auth/account.service.ts` and its specs share a file name with a moved file. Never search-and-replace on the bare name `account.service`; always match the Bank path.
- `account-fields.ts`, `entities/` and `dto/field-validators.ts` stay. `account-fields.ts` still needs its `UpdateAccountDto` import rewritten.
- Similarity of 90% is an aim. Import-heavy files will probably fall below it, as in #316 and #317; they must still show as renames, and only import lines may differ.
- `docs/agents/` normally belongs to the architect, but the issue assigns the whole change to `backend`, so step 03 ships in the same PR.
- If a file turns out to have a clearly better owner, it may go elsewhere, and the PR must record it.
