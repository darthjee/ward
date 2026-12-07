# Backend Plan: Split oversized bank transactions and transfers specs

Main plan: [plan.md](plan.md)

## Overview
Bring each of the eight specs listed in issue #236 under 300 lines without changing
what is tested. The files are split by behavior, using the dotted naming
(`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`). Duplicated setup moves into new
support files under `backend/src/bank/tests/support/`. No production code changes.
The 8 files become about 19 specs and 8 new support files.

## Context
- This is part of epic #232. `backend/eslint.config.mjs` currently turns `max-lines` off
  for spec files. A later sub-issue re-enables it at 300 lines.
- Sibling splits #233, #234 and #235 set the pattern to follow:
  - one commit per source file;
  - the commit message records the baseline and the result, e.g.
    `Baseline 432 lines / 53 tests; now 283 + 154 lines, 53 tests unchanged`;
  - `describe`/`it` titles stay unchanged;
  - the original file is kept for the main aspect, or deleted and replaced by aspect files.
- Support-file pattern: `support/accountant.fixtures.ts`.
  - It exports a factory `accountantE2e(getApp, getRepos)` that reads `app`/`repos`
    lazily, because specs assign them in `beforeAll`.
  - It has JSDoc on every export and a top comment naming the specs that use it.
- Support files are not specs:
  - they fall under the general `max-lines: ['warn', 300]` rule;
  - they count toward coverage (`collectCoverageFrom` excludes only `*.spec.ts` and
    `*.e2e-spec.ts`), so every branch in a new helper must run.
- Jest picks up new file names automatically: `rootDir: 'src'` and
  `testRegex: '.*\\.(spec|e2e-spec)\\.ts$'`.

## Steps

- [01 — Record baselines](backend/01-record-baselines.md)
- [02 — Split transactions.e2e-spec.ts](backend/02-split-transactions-e2e.md)
- [03 — Add shared lock-state support and split transaction-locks.e2e-spec.ts](backend/03-split-transaction-locks-e2e.md)
- [04 — Split transfer-locks.e2e-spec.ts](backend/04-split-transfer-locks-e2e.md)
- [05 — Add transfer e2e support and split transfers.e2e-spec.ts](backend/05-split-transfers-e2e.md)
- [06 — Split transfer-links.e2e-spec.ts](backend/06-split-transfer-links-e2e.md)
- [07 — Split transaction.service.write.spec.ts](backend/07-split-transaction-service-write.md)
- [08 — Split transfer-pair.writer.spec.ts](backend/08-split-transfer-pair-writer.md)
- [09 — Split transfer-link.writer.spec.ts](backend/09-split-transfer-link-writer.md)
- [10 — Final verification](backend/10-final-verification.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Never run `yarn` on the host. Always go through `docker-compose run --rm ward_tests ...`.
- `jest.mock(...)` calls are hoisted per file, so a helper module cannot carry them. Every
  new e2e spec copies the source spec's `jest.mock` block verbatim.
- Every new e2e file boots its own app in `beforeAll`/`afterAll` (`buildBankTestApp` plus
  `seedOrgRoles` where used), so e2e runtime grows slightly. That is expected.
- Existing support files are only edited additively. No existing support file needs a
  change:
  - `in-memory-bank-repos.ts` is at 298 lines and must not grow;
  - the lock-recording manager in `build-transfer-pair.ts` logs a different format from
    the one in `transfer-link.writer.spec.ts`, so leave both as they are.
- No cross-module helpers. Everything stays under `backend/src/bank/tests/`.
- Line estimates come from exploration. If a resulting file still exceeds 300 lines, split
  it further by the next natural `describe` boundary instead of compressing code.
- Test counts must match the jest-reported count per original file, not the source
  `it(` count, because `it.each`/`describe.each` expand.
