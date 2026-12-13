# Issue: Move mail tests to backend/tests/mail

## Description

Part of Epic #253 — moving backend tests out of `backend/src/<module>/tests/` into a top-level `backend/tests/<module>/` tree, so production and test code are separated and the production image can drop tests in one step.

Move **`mail`** (`backend/src/mail/tests/`, 18 files) to `backend/tests/mail/`, rewriting imports into `src/`.

Depends on the `health` sub-issue (#254, already merged), which landed the shared Jest / tsconfig / ESLint changes that find tests in both `src/` and `tests/`.

## Specifics

- `template-registry.spec.ts` resolves fixtures via `join(__dirname, 'fixtures', …)`: move `fixtures/` (all `templates-*` folders, including `templates-empty/.gitkeep`) together with it so the path keeps working unchanged.
- `password-recovery.template.spec.ts` loads the **production** templates via `join(__dirname, '..', 'templates')` (i.e. `backend/src/mail/templates`). After the move this must point to `join(__dirname, '..', '..', 'src', 'mail', 'templates')`; the production templates stay in `src/`.
- `support/mail-service-setup.ts` and `support/mail.fixtures.ts` move to `backend/tests/mail/support/`; their `../../mail.*.js` imports become `../../../src/mail/*.js`. No file outside `backend/src/mail/tests/` imports them.

## Conventions (from Epic #253)

- Target layout: `backend/src/<module>/tests/<sub>/…` → `backend/tests/<module>/<sub>/…`, preserving the subtree (`support/`, `integration/`, `fixtures/`, …). Use `git mv` so history follows.
- Moved specs use **plain relative imports** into `src/` with the explicit `.js` suffix (e.g. `../../src/mail/mail.config.js`). No path alias.
- No change to test content beyond import paths and filesystem paths.

## Acceptance criteria

- Before vs after: `yarn test` and `yarn test:integration` report the same number of test suites and tests.
- `yarn coverage` percentages unchanged; no `tests/` file appears in the coverage report.
- `yarn lint` and `yarn typecheck` pass and cover the moved files.
- `yarn build` still emits `dist/main.js` and no test files.
- `backend/src/mail/tests/` no longer exists.

Responsible agent: **backend**.
