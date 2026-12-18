# Backend Plan: Group mail service specs into backend/tests/mail/mail.service

Main plan: [plan.md](plan.md)

## Overview
Group the three specs that cover `backend/src/mail/mail.service.ts` in a folder named after that
file, then record the convention in the contributing guide and the mail module doc.

## Context
- `backend/tests/mail/` is flat: three of its eight specs test `mail.service.ts`, and only their
  file-name prefix shows it.
- `backend/src/mail/` stays flat, and so do the other five specs, `fixtures/` and `support/`.
- `support/mail-service-setup.ts` and `support/mail.fixtures.ts` name the specs in comments without
  paths, so those comments stay correct.
- No tooling change is needed: Jest's `testMatch` (`tests/**/*.{spec,e2e-spec}.ts`), the
  `tsconfig.json` include (`tests/**/*.ts`) and the ESLint globs already cover nested folders.

## Implementation Steps

### Step 1 — Move the specs and update their imports
First run the unit suite and note the "Test Suites" and "Tests" totals as the baseline.

Then `git mv` the three specs, names unchanged, into `backend/tests/mail/mail.service/`, and update
only their relative imports:

| Spec | Old import | New import |
|------|------------|------------|
| all three | `./support/mail-service-setup.js` | `../support/mail-service-setup.js` |
| all three | `./support/mail.fixtures.js` | `../support/mail.fixtures.js` |
| `mail.service.spec.ts` | `../../src/mail/mail.service.js` | `../../../src/mail/mail.service.js` |

Run the suite again: both totals must match the baseline. Run lint and typecheck too.

### Step 2 — Document the convention and the new layout
**`docs/agents/contributing.md`**, "Tests mirror the source" rule:

- Add a bullet after "Placement rule", for example **Several specs for one source file**, stating:
  - a source file with two or more specs gets a folder with its exact file name minus `.ts`:
    `tests/<module>/[<concern>/]<file>/`, such as `tests/mail/mail.service/` for
    `src/mail/mail.service.ts`;
  - spec file names do not change, and a source file with a single spec gets no folder;
  - every spec kind counts (unit, e2e, integration), but only specs that belong in the same test
    folder: an e2e spec placed in another concern's folder because of its route stays there;
  - shared helpers stay in `support/`, even when only one source file's specs use them.
- In "Transitional state", keep the existing #342 entry and add that the other modules (`auth`,
  `bank`, `core`) are tolerated without these folders until
  [#344](https://github.com/darthjee/ward/issues/344) lands. The sentence currently introduces a
  single legacy case, so reword it to cover both.

**`docs/agents/modules/mail.md`**, "Testing" section:

- In the intro, say that the three `mail.service*` specs live in `backend/tests/mail/mail.service/`
  (linking the contributing rule) and still share `backend/tests/mail/support/`.
- Change the three `backend/tests/mail/mail.service*.spec.ts` bullet paths to
  `backend/tests/mail/mail.service/...`. Leave the other bullets as they are.

## Files to Change
- `backend/tests/mail/mail.service.spec.ts` → `backend/tests/mail/mail.service/mail.service.spec.ts` — move, three import paths
- `backend/tests/mail/mail.service.send-email.spec.ts` → `backend/tests/mail/mail.service/mail.service.send-email.spec.ts` — move, two import paths
- `backend/tests/mail/mail.service.send-email-template.spec.ts` → `backend/tests/mail/mail.service/mail.service.send-email-template.spec.ts` — move, two import paths
- `docs/agents/contributing.md` — add the convention and the #344 transitional note
- `docs/agents/modules/mail.md` — update the "Testing" section

## CI Checks
Run through Docker, never on the host:

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Out of scope: any change to `backend/src/`, the mail fixtures or the shared helpers, and applying
  the convention to `auth`, `bank` and `core` (#344, which depends on this issue).
- Check with `git diff -M --stat` that the specs show as renames and that the diff holds nothing
  beyond renames, import paths and documentation.
- No endpoint, auth, proxy or input-handling change, so no `security` or `cache` review is needed.
