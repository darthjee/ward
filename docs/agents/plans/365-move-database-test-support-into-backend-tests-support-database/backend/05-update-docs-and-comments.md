# Update documentation and the Jest config comment

Update the documentation and comments that name the moved harness. Do not change any Jest, TypeScript or ESLint setting.

- `docs/agents/architecture/backend.md`: the integration specs section (lines 289 to 291 and 300) and the `tests/database/` mirror section (lines 302 to 310), which describes a `support/` folder that moves. The schema and migration specs stay in `tests/database/integration/`; only the harness moves.
- `docs/agents/environment-variables.md` (lines 38 to 42): the five `WARD_TEST_MYSQL_*` rows name `backend/tests/database/integration/` as the consumer. Update them to the new harness location.
- `docs/agents/modules/auth.md` (line 78) and `docs/agents/modules/bank.md` (lines 180 to 183): only their mentions of the harness.
- `docs/agents/contributing.md` (lines 138 to 139): the sentence saying Database support stays in `tests/<module>/` until Epic #363 finishes. Update the Database part so it matches the new layout.
- `docs/agents/folder-structure.md`: check for any mention of the moved paths and update if present.
- `backend/jest.integration.config.mjs` (lines 7 to 8): the path in its comment only.

Finish by searching `backend/`, `docs/agents/` (excluding `issues/` and `plans/`), `.claude/agents/` and `.github/agents/` for `tests/database/support`, `tests/database/integration/test-data-source`, `tests/database/integration/schema-inspection` and `tests/database/integration/support`. None may remain for what this issue moves.

## Files to Change
- `docs/agents/architecture/backend.md` — integration and `tests/database/` mirror sections
- `docs/agents/environment-variables.md` — `WARD_TEST_MYSQL_*` consumer column
- `docs/agents/modules/auth.md` — harness mention
- `docs/agents/modules/bank.md` — harness mention
- `docs/agents/contributing.md` — Database support clause
- `docs/agents/folder-structure.md` — only if it names the moved paths
- `backend/jest.integration.config.mjs` — comment path only
