# Architect Plan: Clean up after moving backend tests: transitional config, production Dockerfile and docs

Main plan: [plan.md](plan.md)

## Shared contracts

- Specs live only in `backend/tests/<module>/`. Jest discovers them only there:
  - `testMatch: ['<rootDir>/tests/**/*.{spec,e2e-spec}.ts']` for the unit and e2e run.
  - `['<rootDir>/tests/**/*.integration-spec.ts']` for the integration run.
- `roots: ['src', 'tests']` stays, so coverage still reports on all of `src/`.
- `tsconfig.build.json` builds `src/**/*.ts` only (`rootDir: ./src`). Its `exclude` is just
  `node_modules` and `dist`.
- The production image deletes `tests/` in the builder stage.

## Implementation Steps

Run this after `backend` and `infra` finish, so the docs match the merged config.

### Step 1 — Fix the stale references listed in the issue

- `docs/agents/environment-variables.md` (lines 37–41, `WARD_TEST_MYSQL_*` rows): change the
  source column from `backend/src/database/tests/integration/` to
  `backend/tests/database/integration/`.
- `docs/agents/architecture/backend.md`:
  - **Source tree** (around lines 41, 48, 56, 66): remove the `tests/` entries under
    `core/`, `health/`, `auth/` and `mail/`. Add a short note that specs live in
    `backend/tests/<module>/`, mirroring `src/`, and point to `contributing.md` for the
    placement rules.
  - **Build** (around line 98): replace the description of the
    `**/*.spec.ts`/`**/*.e2e-spec.ts`/`src/**/tests/**` exclude. Say that
    `tsconfig.build.json` pins `rootDir: ./src` and `include: ["src/**/*.ts"]`, so nothing
    under `backend/tests/` is compiled into `dist/`.
  - **Integration harness** (around line 286): `src/database/tests/integration/` becomes
    `tests/database/integration/`.
  - Add one sentence on spec discovery: Jest `testMatch` only looks under `tests/`, while
    `roots` keeps `src` for coverage.
- `.claude/agents/backend.md`:
  - **Scope** (lines 18–19): replace the two-location wording with
    `backend/tests/<module>/` only, and add `jest.integration.config.mjs` to the list of
    owned files.
  - **Build note** (around line 59): drop the colocated-spec and `src/**/tests/**` wording
    and describe the `rootDir`/`include` mechanism instead.
  - **Standard module structure** (line 95): remove `tests/` from the module's folders, and
    say specs go to `backend/tests/<name>/`.
  - **File naming** (line 134): change "under the module's `tests/` folder" to "under
    `backend/tests/<module>/`".
  - **Tests (Jest)** (lines 146–152): rewrite the transitional Epic #253 paragraph as the
    final rule:
    - Every module's specs live in `backend/tests/<module>/`, mirroring `src/<module>/`.
    - Specs import from `src/` with relative `.js` imports.
    - Jest only runs specs under `tests/`.
    - Specs are never placed under `src/`.
- `AGENTS.md` (around line 100): remove `tests/` from the standard module structure list, and
  add that specs live under `backend/tests/<module>/`.
- `docs/agents/folder-structure.md` (line 31, `src/core/` row): remove `tests/`. If no row
  for `backend/tests/` exists yet, add one.

### Step 2 — Re-grep for leftovers

Run these commands, excluding `docs/agents/issues` and `docs/agents/plans`:

- `grep -rnE "src/[^ ]*/tests|src/\*\*/tests" docs .claude/agents AGENTS.md`
- a search for "transitional" and `#253` spec-location wording

Fix any remaining stale reference. Known non-matches that must stay as they are:

- `docs/agents/contributing.md`'s "Transitional state" bullet (around line 125). It is about
  the concern sub-folder layout inside `tests/<module>/` (#297/#298/#299), not about spec
  location.
- The proxy's `extension/tests/` references.

## Files to Change

- `docs/agents/environment-variables.md`: `WARD_TEST_MYSQL_*` source path.
- `docs/agents/architecture/backend.md`: source tree, Build section and integration harness
  path.
- `.claude/agents/backend.md`: scope, build note, module structure, file naming and the
  Tests (Jest) section.
- `AGENTS.md`: module structure list.
- `docs/agents/folder-structure.md`: the `src/core/` row, and a `backend/tests/` row if it is
  missing.

## Notes

- The issue explicitly names the architect as the docs owner. This plan file therefore
  exists even though the coordinator normally takes no part in the agent split.
- `.claude/agents/backend.md` is outside every specialist's scope. The architect edits it as
  the fallback owner.
