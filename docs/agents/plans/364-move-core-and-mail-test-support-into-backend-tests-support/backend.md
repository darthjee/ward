# Backend Plan: Move Core and Mail test support into backend/tests/support

Main plan: [plan.md](plan.md)

## Shared contracts

The four target paths are fixed, because the architect documents them in parallel. Do not edit `docs/agents/`, `.claude/` or `.github/`, and stage only files under `backend/tests/`.

## Implementation Steps

### Step 1 — Record the baseline

Before any move, run `yarn coverage` and `yarn test:integration` (commands under CI Checks). Note the suite count, test count and coverage percentages of each, for the comparison in Step 2 and for the PR.

### Step 2 — Move the files and rewrite the imports

Create `backend/tests/support/core/` and `backend/tests/support/mail/`, then use `git mv`:

| From | To |
|---|---|
| `tests/core/support/console-spies.test-support.ts` | `tests/support/core/console-spies.ts` |
| `tests/core/support/route-discovery.ts` | `tests/support/core/route-discovery.ts` |
| `tests/mail/support/mail-service-setup.ts` | `tests/support/mail/mail-service-setup.ts` |
| `tests/mail/support/mail.fixtures.ts` | `tests/support/mail/mail.fixtures.ts` |

If another file has appeared in either old `support/` folder, move it by the same rule.

The moved files need **no content edit**: their depth is unchanged, so `../../../src/...`, `SRC_ROOT` in `route-discovery.ts` and `./mail.fixtures.js` still resolve. Leave no re-export files behind.

Rewrite the imports in the seven specs, keeping the `.js` extension:

| Specs | Old | New |
|---|---|---|
| `cache-policy.coverage.spec.ts`, `min-org-role.coverage.spec.ts` | `../support/route-discovery.js` | `../../support/core/route-discovery.js` |
| `logger.service.spec.ts`, `request-logging.e2e-spec.ts` | `../support/console-spies.test-support.js` | `../../support/core/console-spies.js` |
| the three `mail.service*` specs | `../support/mail-service-setup.js`, `../support/mail.fixtures.js` | `../../support/mail/mail-service-setup.js`, `../../support/mail/mail.fixtures.js` |

In `cache-policy.coverage.spec.ts`, also change the comment's `support/route-discovery.ts` to `support/core/route-discovery.ts`.

The current import order should stay valid. If `yarn lint` reports `import/order`, reorder only import lines in these specs.

**Verify:**

- All CI Checks pass, with suite counts, test counts and coverage equal to the baseline.
- `tests/core/support/` and `tests/mail/support/` no longer exist.
- `grep -rnE "(core|mail)/support|console-spies\.test-support" backend/tests` and `grep -rn "'\.\./support/" backend/tests/core backend/tests/mail` find nothing.
- `git diff -M --stat origin/main -- backend` shows four 100% renames plus the seven edited specs, and nothing else.

## Files to Change

Moved, content unchanged: the four files in the table above.

Imports rewritten:

- `backend/tests/core/cache/cache-policy.coverage.spec.ts` — import and comment
- `backend/tests/core/owner/min-org-role.coverage.spec.ts`
- `backend/tests/core/logging/logger.service.spec.ts`
- `backend/tests/core/logging/request-logging.e2e-spec.ts`
- `backend/tests/mail/mail.service/mail.service.spec.ts`
- `backend/tests/mail/mail.service/mail.service.send-email.spec.ts`
- `backend/tests/mail/mail.service/mail.service.send-email-template.spec.ts`

## CI Checks
- `backend/`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Run everything through Docker, never on the host.
- Do not touch `backend/src/` or the Jest, TypeScript and ESLint settings. They match `tests/**`, so they already cover the new folder.
- `tests/mail/fixtures/` (template data) stays where it is, as do the support files of Database, Auth and Bank.
