# Backend Plan: Move Bank account specs into backend/tests/bank/accounts/

Main plan: [plan.md](plan.md)

## Overview
This is a content-preserving move of 20 account specs into `backend/tests/bank/accounts/`. Only
directories and relative specifiers change. It is the first folder child of Epic #277, and its PR
sets the pattern for the other nine children (#280–#288).

## Context
- **Blocked by #259.** At planning time #259 had not landed. The specs still live flat in
  `backend/src/bank/tests/`, `backend/tests/` only has `core/` and `health/`, and
  `origin/issue-259` contains only its issue and plan commits. Implementation must start from the
  post-#259 layout. In that layout, source specifiers read `'../../src/bank/…'` /
  `'../../src/core/…'`. Harness and fixture specifiers stay `'./support/…'`,
  `'./account.test-support.js'` and `'./bank-controllers.test-support.js'`. If #259 is not
  merged yet, stop: do not do #259's work here.
- All 20 listed files exist (checked against the pre-#259 location). The only other account-prefixed
  spec, `account-type.registry.spec.ts`, tests `src/bank/account-types/account-type.registry.ts`.
  It belongs to the `account-types/` child of #277, so it is **not** moved here. The
  `accountant*` specs go to `accountant/`.
- Specifier shapes found in the 20 files:
  - Bank sources: `'../<file>.js'`, `'../dto/…'`, `'../entities/…'` and `'../account-types/…'`.
    After #259 they become `'../../src/bank/…'`.
  - Core: `'../../core/http/error-codes.js'`. After #259 it becomes `'../../src/core/…'`.
  - Harness: `'./support/…'` (52 occurrences).
  - Shared fixtures: `'./account.test-support.js'` (11) and `'./bank-controllers.test-support.js'` (1).
  - All specifiers are single-quoted.
  - There is no dynamic `import()`, `require()`, `__dirname`, snapshot or `export … from`.
  - `import type` occurs on 10 lines.
  - Two files have a multiline import ending in a `} from '…'` line:
    `account-reconciliation-guard.spec.ts` and `accounts.owner-context.e2e-spec.ts`.
- No moved file imports another moved file. The two shared fixtures (`account.test-support.ts`,
  `bank-controllers.test-support.ts`) are used by 49 bank files and stay at the root.
- Six e2e specs have 29 single-line `jest.mock(…, () => jest.requireActual(…))` lines:
  - `account-reconciliation-locks` has 4.
  - `accounts.caching`, `.create`, `.list`, `.owner-context` and `.update` have 5 each.
  - Every `requireActual` target is under `support/` (`in-memory-ledger.query`,
    `in-memory-reconciliation.query`, `in-memory-provider-bills-summary.query`,
    `in-memory-transfer-counterpart.query`).
  - `account-balances.query.js` is deliberately mocked with `in-memory-ledger.query.js`. This is
    not a typo, so keep it.
- No config change is needed:
  - `jest.config.mjs` has `roots: ['src','tests']` and a `testRegex` without depth limits.
  - `tsconfig.json` includes `tests/**/*.ts`.
  - `tsconfig.build.json` covers only `src/**`.
  - ESLint globs are `**/*.ts`, and lint runs on `eslint src tests`.
  - Coverage collects from `src/**` only, so the percentages cannot shift from this move.

## Steps

- [01 — Move the files with git mv](backend/01-git-mv-account-specs.md)
- [02 — Rewrite relative specifiers](backend/02-rewrite-relative-specifiers.md)
- [03 — Verify resolution and run checks](backend/03-verify-and-run-checks.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Hard dependency on #259. Before step 01, confirm that `backend/tests/bank/` exists on `main`
  and that `backend/src/bank/tests/` is gone.
- Before moving anything, record `yarn test` suite and test counts on `main` (`docker-compose run --rm
  ward_tests yarn test`). The acceptance criteria compare against them.
- Use two commits: a pure-rename commit, then a rewrite commit. Git then tracks the renames, and
  `git diff -M --stat` shows only renames with hunks on import or mock lines. This follows #255
  (a42d582).
- **Sed order matters.** Apply `'../` → `'../../` before `'./` → `'../`. In the reverse order, the
  second rule would match the output of the first and add two `../`.
- Do not anchor the sed to `^import`. That would miss the two multiline `} from '…'` lines.
- Do not touch `support/`, the root fixtures, `jest.config.mjs`, `tsconfig*.json` or
  `eslint.config.mjs`. If any of them seems to need a change, stop and revisit the issue.
- Pilot duties for #277: put the exact sed command in the PR description. If a rule proves wrong
  in practice, record it in the PR and comment on #277.
- Docs: no doc lists the `tests/bank` layout or the 20 specs, so no doc update is required. An
  optional architect follow-up could mention the `tests/bank/<concern>/` convention in the backend
  agent docs once the epic completes.
