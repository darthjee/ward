# Backend Plan: Move Bank reconciliation specs into backend/tests/bank/reconciliations/

Main plan: [plan.md](plan.md)

## Overview
Move the 14 reconciliation specs from `backend/tests/bank/` into the new
`backend/tests/bank/reconciliations/` subfolder with `git mv`, then add exactly one `../` to every
relative specifier (imports, `jest.mock` paths and `jest.requireActual` paths), then restore the
`import/order` lint ordering. Same shape as #279 (`accounts/`) and #282 (`provider-bills/`).

## Context
- Epic #277 organises the flat Bank test folder by concern; #259, #279, #280, #281 and #282 are
  merged.
- Verified on `issue-286`: all 14 files exist at the root of `backend/tests/bank/`, and
  `backend/tests/bank/reconciliations/` does not exist yet. No other root-level spec belongs to this
  concern: `bank-module.loader.spec.ts` (imports `ReconciliationService` among the services the
  loader wires) and `transaction-response.spec.ts` (uses the `Reconciliation` entity as a fixture)
  test other units and stay. `accounts/account-reconciliation-*` specs stay in `accounts/`;
  `support/` is untouched.
- Every relative specifier in the 14 files is one of `../../src/…`, `./support/…` or
  `./account.test-support.js`; there are no dynamic `import()` / `require()` calls and every
  `jest.mock(…, () => jest.requireActual(…))` is on a single line. The issue's mapping covers all
  of them.
- No file outside the 14 imports any of them. The bare-filename cross-references in comments
  (e.g. `reconciliations.e2e-spec.ts:16-17`, `reconciliation-lifecycle.e2e-spec.ts:149`) are names,
  not paths, and stay unchanged.
- No config change is needed: `backend/jest.config.mjs` has `roots: ['src', 'tests']` and a
  depth-agnostic `testRegex`; `tsconfig.json` includes `tests/**/*.ts`; `tsconfig.build.json`
  only includes `src/**/*.ts`; ESLint rules match `**/*.ts` / `**/*.spec.ts` / `**/*.e2e-spec.ts`.

## Steps

- [01 — Rename the specs into reconciliations/](backend/01-git-mv-specs.md)
- [02 — Rewrite relative specifiers](backend/02-rewrite-specifiers.md)
- [03 — Reorder imports and verify](backend/03-reorder-imports-and-verify.md)

## CI Checks
- `backend`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Record the suite/test counts and coverage percentages from `yarn coverage` before step 01 (or
  on `main`) so the acceptance criteria (same counts, unchanged coverage) can be checked.
- The five e2e specs carry 4 or 5 single-line `jest.mock(…, () => jest.requireActual(…))` pairs
  each (21 lines in total). Both paths on every line must gain one `../`; a mock path that
  resolves to a different existing file would silently swap the mock, so review each changed
  mock line.
- Do not touch `support/`, root shared fixtures, `jest.config.mjs`, `tsconfig*.json` or
  `eslint.config.mjs`. If any seems to need a change, the mapping is wrong: stop and revisit.
- Never run `yarn` on the host; always use `docker-compose run` against `ward_tests`.
- No new endpoint, auth, proxy or input-handling change: no `security` or `cache` review needed.
