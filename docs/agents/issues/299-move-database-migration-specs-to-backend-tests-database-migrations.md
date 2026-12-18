# Issue: Move database migration specs to backend/tests/database/migrations

## Description

Spun off from #289. The project-wide goal is for each module's tests to mirror its source tree: `backend/tests/<module>/<concern>/` ↔ `backend/src/<module>/<concern>/`.

The database specs were already moved out of `src/` by #257, but they still sit flat in `backend/tests/database/` (19 migration specs plus `mysql-ssl.spec.ts`), while the source has a `migrations/` concern folder. `docs/agents/contributing.md` still lists this as a tolerated transitional state.

## Solution

1. Move the 19 `*-migration.spec.ts` files to `backend/tests/database/migrations/`, mirroring `backend/src/database/migrations/`. Keep the file names: `<module>-<action>-migration.spec.ts`, without the source timestamp. Update their relative imports (`../../../src/database/migrations/...` and `../support/fake-query-runner.js`).
2. Move `fake-query-runner.ts` to `backend/tests/database/support/`. Only the 19 migration specs import it.
3. Keep `mysql-ssl.spec.ts` at the root of `backend/tests/database/`, like its source.
4. Document the layout in the existing "Testing" section of `docs/agents/architecture/backend.md`, including the migration spec naming above. There is no new `docs/agents/modules/database.md`: `database` is infrastructure, not a feature module.
5. In `docs/agents/contributing.md`, remove the transitional note about `tests/database/`. If #342 is still open, replace it with one that points there for the Bank integration specs.

## Out of scope

- Any change under `backend/src/database/`. In particular, `migrations/` is not split by module: production boot loads migrations through the `dist/database/migrations/[0-9]*.js` glob, which would silently skip files in sub-folders, and a single folder keeps the timestamp order easy to follow.
- `backend/tests/database/integration/`: the 16 schema and migration integration specs and the shared harness stay where they are (the harness is also imported by Auth specs).
- The 13 Bank query/service integration specs in that folder, which move to `backend/tests/bank/<concern>/` in #342.
- New specs for the 10 migrations that have no unit spec today.
- Any behavior change.

## Alternatives considered

- **Keep the specs flat:** rejected, because the source already has a `migrations/` concern folder and the convention requires tests to mirror it.
- **Split the specs into `migrations/auth/` and `migrations/bank/`:** rejected, because the source is not split; the file-name prefix already identifies the module.
- **Rename the specs to match the timestamped source names:** rejected, because it adds noise to a pure move and the current names are easier to read.
- **Move the Bank integration specs here too:** rejected in favor of #342, to keep each PR limited to one module.

## Acceptance criteria

- The unit and integration suites pass with the same spec-file and test counts as before.
- Lint and typecheck pass.
- The diff contains only renames, import-path updates and documentation.

## Notes

- Responsible agent: **backend** (the documentation edits are part of the same change).
- This is a single issue, not an Epic.
- It does not depend on #342; the two can be merged in either order.
- No Jest, TypeScript, ESLint or CI config change is needed: the existing globs already cover the new folders.
