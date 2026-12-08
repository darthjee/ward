# Backend Plan: Split oversized mail specs

Main plan: [plan.md](plan.md)

## Overview
`backend/src/mail/tests/mail.service.spec.ts` is 346 lines (limit 300 once #232 re-enables `max-lines` for specs). It has ~68 lines of top-level static data (L1–68), a closure-based setup (L70–90), and three groups of tests:

| Block | Lines | Tests |
|---|---|---|
| `describe.each(entryPoints)('$name')` (shared contract) | L92–201 | 8 × 2 = 16 |
| `describe('sendEmail')` | L203–280 | 7 |
| `describe('sendEmailTemplate')` | L282–345 | 5 |

Baseline: **346 lines / 28 tests** (confirmed with a focused jest run: 1 suite, 28 passed).

Target layout:

| File | Content | Est. lines | Tests |
|---|---|---|---|
| `tests/support/mail.fixtures.ts` (new) | `enabledConfig`, `disabledConfig`, `validParams`, `templates`, `templateParams` | ~50 | – |
| `tests/support/mail-service-setup.ts` (new) | `setupMailService()` builder | ~35 | – |
| `tests/mail.service.spec.ts` (trimmed) | `EntryPoint` type + `entryPoints` table + shared `describe.each` | ~150 | 16 |
| `tests/mail.service.send-email.spec.ts` (new) | `sendEmail`-only cases | ~100 | 7 |
| `tests/mail.service.send-email-template.spec.ts` (new) | `sendEmailTemplate`-only cases | ~85 | 5 |

No production code changes — `MailService` is not split.

## Context
Part of epic #232. Conventions from the sibling splits (#236–#239, e.g. commits 2fdf8a6, 9116948):

- Dotted aspect names next to the original spec; the original file keeps the core/shared cases.
- Support files live in the module's `tests/support/` (created here for `mail`). Setup builders are named `<thing>-service-setup.ts` exporting `setup<Thing>Service()` that returns a bag of fresh doubles (see `backend/src/auth/tests/support/password-reset-service-setup.ts`); constants go in `<domain>.fixtures.ts` (see `backend/src/bank/tests/support/bills.fixtures.ts`).
- Each support file starts with a `// Shared by the ... unit specs (a, b, c).` comment; exported functions carry JSDoc with described `@param`/`@returns`.
- `backend/src/mail/tests/fixtures/` (template directories for `template-registry`) is left untouched.
- No jest/tsconfig changes needed: `testRegex` only matches `*.spec.ts`, and `tsconfig.build.json` already excludes `src/**/tests/**`.

## Steps

- [01 — Extract mail fixtures and service setup](backend/01-extract-support-files.md)
- [02 — Move sendEmail-only cases to their own spec](backend/02-split-send-email-spec.md)
- [03 — Move sendEmailTemplate-only cases and trim the shared spec](backend/03-split-send-email-template-spec.md)

## CI Checks
Use `--no-deps`: unit specs don't need MySQL, and starting `ward_tests` with deps can clash on port 3306 with another worktree's MySQL.

- Focused count: `docker-compose run --rm --no-deps ward_tests yarn jest src/mail/tests/mail.service` — expect 3 suites, 28 tests.
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)

## Notes
- **Coverage trap:** `collectCoverageFrom` covers `support/*.ts`. An export that no spec imports leaves its export getter uncovered, and an unused default-parameter branch is uncovered too (fixed in 2fdf8a6). Every export in the support files must be imported by at least one spec, and every default parameter must be both used and overridden somewhere. With this plan, `makeService`'s `methodsArg` default is used by most tests and overridden by the shared spec's "per-call method" test.
- Drop `makeService`'s unused `templatesArg` parameter (no test passes it) to avoid an uncovered default branch; `templates` from the fixtures is always used.
- Keep `EntryPoint` / `entryPoints` in `mail.service.spec.ts`, its only consumer. If they are moved to the fixtures instead, both branches of the `overrides = {}` default are already exercised.
- Test bodies are moved verbatim — only the setup wiring changes — so coverage of `mail.service.ts` is unchanged.
- The existing `afterEach(() => jest.restoreAllMocks())` is a no-op (no spies) but keep it in each spec for parity.
- Record the baseline and result in the commit message, e.g. "Baseline 346 lines / 28 tests; now X + Y + Z lines (+ support files), 28 tests unchanged".
- Support files are subject to the normal `max-lines: 300` and `import/order` rules.
