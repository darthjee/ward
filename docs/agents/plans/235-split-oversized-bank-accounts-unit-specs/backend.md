# Backend Plan: Split oversized bank accounts unit specs

Main plan: [plan.md](plan.md)

## Overview

Reduce four bank account unit specs under `backend/src/bank/tests/` to ≤ 300 lines each,
without changing what is tested. Each file is split by behavior under test, following the
dotted naming (`<subject>.<aspect>.spec.ts`), with shared builders/helpers moved into new,
domain-named files in `backend/src/bank/tests/support/`. No production code changes.

## Context

- Epic #232 will re-enable `max-lines` (warn, 300) for spec files; today
  `backend/eslint.config.mjs` turns it off for `**/*.spec.ts`. Support files under
  `tests/support/` already fall under the 300-line rule.
- Baseline (jest-reported, all passing), measured with
  `docker-compose run --rm -T --no-deps ward_tests yarn jest <paths>`:

  | File | Lines | Tests |
  |---|---|---|
  | `account.service.regular.spec.ts` | 432 | 53 |
  | `account.service.scheduled.spec.ts` | 307 | 35 |
  | `debt-account.handler.spec.ts` | 324 | 42 |
  | `account-dtos.spec.ts` | 308 | 136 |
  | **Total** | | **266** |

- Expected result:

  | File | Est. lines |
  |---|---|
  | `account.service.regular.spec.ts` | ~280 |
  | `account.service.regular.update.spec.ts` (new) | ~155 |
  | `account.service.debt.spec.ts` (new) | ~171 |
  | `account.service.provider-expense.spec.ts` (new) | ~142 |
  | `account.service.scheduled.spec.ts` | deleted |
  | `debt-account.handler.spec.ts` | ~173 |
  | `debt-account.handler.update.spec.ts` (new) | ~127 |
  | `rate.spec.ts` (new) | ~15 |
  | `support/debt-account-handler.fixtures.ts` (new) | ~40 |
  | `account-dtos.spec.ts` | ~90 |
  | `account-dtos.nested.spec.ts` (new) | ~211 |
  | `support/account-dtos.pipes.ts` (new) | ~35 |

## Steps

- [01 — Split account.service.regular.spec.ts](backend/01-split-account-service-regular.md)
- [02 — Split account.service.scheduled.spec.ts](backend/02-split-account-service-scheduled.md)
- [03 — Split debt-account.handler.spec.ts](backend/03-split-debt-account-handler.md)
- [04 — Split account-dtos.spec.ts](backend/04-split-account-dtos.md)
- [05 — Verify counts, lint and coverage](backend/05-verify.md)

## CI Checks

All commands run through docker-compose, never on the host.

- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- Targeted run: `docker-compose run --rm -T --no-deps ward_tests yarn jest src/bank/tests/<file>.spec.ts`
  (`--no-deps` avoids port 3306 clashes with another worktree's MySQL; unit specs need no DB)

## Notes

- Keep titles identical: when a nested block moves to a new file, re-wrap it in the same
  outer `describe` (`describe('AccountService', …)`, `describe('DebtAccountHandler', …)`)
  so jest's full test names match one to one.
- `import/order` (alphabetized, no blank lines between groups) is an error in this repo; #233
  needed a follow-up commit for it. Run `yarn lint` after each split.
- Support files: only create new domain-named files; existing shared support files
  (`account-service-setup.ts`, `account.test-support.ts`, `in-memory-where.ts`, …) may be
  reused and only edited additively — none needs editing here.
- `transaction-dtos.spec.ts` has its own identical `isoDay`; leave it untouched (out of scope,
  avoids conflicts with parallel #232 sub-issues).
- Follow the #234 convention: one commit per file split, recording the baseline and the
  unchanged test count in the commit message; put the before/after totals (266 → 266) in the PR.
