# Plan: Move the frontend API core to client/api/ and document the new layout

Issue: [376-move-the-frontend-api-core-to-client-api-and-document-the-new-layout.md](../../issues/376-move-the-frontend-api-core-to-client-api-and-document-the-new-layout.md)

## Overview
Move the HTTP core of the frontend client layer into `client/api/` and its specs into
`specs/assets/js/client/api/`, update every importer (about 91 files, 93 imports), the five
JSDoc `module:client/ApiClient` links, and the docs. After this, both `client/` roots hold only
the `api/`, `auth/`, `bank/` and `events/` folders.

## Context
- Epic #372 groups the flat `client/` folders. `events/` (#373), `auth/` (#374) and `bank/`
  (#375, merged as #379) are done; only the HTTP core is left at the root.
- Spec-folder convention (from backend #344, already used in `client/auth/AccountsClient/` and
  `client/bank/BankClient/`): a source file with two or more specs gets a spec folder named
  after it; spec file names do not change; the source file gets no extra folder. `ApiClient`
  has 3 specs, so they go to `api/ApiClient/`; the other 3 specs stay flat in `api/`.
- Exploration found nothing else at either root besides the files listed in the issue.
- No configuration change: `package.json` (`spec_files: ["**/*[sS]pec.js"]`, `test`/`coverage`
  scripts on `specs/**/*[sS]pec.js`), c8 `include: assets/js/**/*.js(x)` and
  `eslint.config.mjs` globs are all recursive.
- All imports are plain static relative imports (no dynamic `import()`, no re-exports, no
  module-path spies), so the update is mechanical.

## Steps

- [01 — Record baseline and move the source files](frontend/01-move-source-files.md)
- [02 — Move the specs and fix their imports](frontend/02-move-specs.md)
- [03 — Verify the move](frontend/03-verify.md)
- [04 — Document the new layout](frontend/04-document-layout.md)

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)
- `frontend`: `docker-compose run --rm ward_fe yarn build` (no CI job; required by the issue)

## Notes
- Never run `yarn` on the host; always go through `docker-compose run --rm ward_fe ...`.
- Use `git mv` for every move so review shows renames; leave no re-export file at old paths.
- The PR description must record the spec count before and after (must be equal) and confirm
  coverage did not drop.
- `api/ApiClient.js` imports `../auth/AuthSession.js` and `auth/` clients import
  `../api/ApiClient.js`. This folder-level dependency already exists and is not a circular
  import between files.
- Step 04 edits `docs/agents/`, `.claude/agents/frontend.md` and `.github/agents/frontend.agent.md`,
  which are the architect's scope. The architect does them, or reviews them if the frontend
  agent drafts them in the same PR.
- If a file that belongs in `client/api/` appears before implementation starts, move it by the
  same rule.
