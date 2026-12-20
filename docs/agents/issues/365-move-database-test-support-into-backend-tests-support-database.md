## Description

Part of Epic #363, which gathers all backend test support code in `backend/tests/support/<module>/`. This issue moves the Database files, including the shared MySQL integration harness. Only file locations, file names and the paths that point to them change.

The Core and Mail sub-issue (#364), which documents the convention, is already merged, so this issue is no longer blocked. Merge this issue before the Auth and Bank sub-issues, because it edits 15 of their integration specs.

Responsible agent: **backend**.

## Problem

The MySQL-backed integration harness is shared by Database, Auth and Bank specs, but it is split between `tests/database/integration/` and a `support/` folder inside it. `test-data-source.ts` and `schema-inspection.ts` sit between the specs.

## Expected Behavior

- The files listed below live at their new paths, and no file or import uses the old ones.
- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates, import reordering and the documentation listed below.

## Solution

### Files to move

| From | To |
|------|----|
| `tests/database/support/fake-query-runner.ts` | `tests/support/database/fake-query-runner.ts` |
| `tests/database/integration/support/account-details-table.behavior.ts` | `tests/support/database/integration/account-details-table.behavior.ts` |
| `tests/database/integration/support/bank-seed.ts` | `tests/support/database/integration/bank-seed.ts` |
| `tests/database/integration/support/migrated-data-source.ts` | `tests/support/database/integration/migrated-data-source.ts` |
| `tests/database/integration/test-data-source.ts` | `tests/support/database/integration/test-data-source.ts` |
| `tests/database/integration/schema-inspection.ts` | `tests/support/database/integration/schema-inspection.ts` |

The importers are the specs in `tests/database/` and 15 integration specs elsewhere: 2 in `tests/auth/sessions/` and 13 in `tests/bank/`.

### Rules

- Use `git mv`, so review shows renames. Do not edit the content of any file beyond its paths, and leave no re-export files at the old paths.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`). ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint settings: they match `tests/**`, so they already cover the new folder.
- If a support file was added since this issue was written, move it by the same rule.
- Finish by searching for the old paths in `backend/`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`. None may remain for what this issue moves.

### Documentation

- `docs/agents/architecture/backend.md`: the integration specs section. The schema and migration specs themselves stay in `tests/database/integration/`; only the harness moves.
- `docs/agents/environment-variables.md`: the `WARD_TEST_MYSQL_*` rows name `backend/tests/database/integration/` as the consumer.
- `docs/agents/modules/auth.md` and `docs/agents/modules/bank.md`: only their mentions of this harness.
- `backend/jest.integration.config.mjs`: the path in its comment (no setting changes).

## Notes

- The four files that leave a `support/` folder keep their folder depth, so their paths into `src/` do not change. `test-data-source.ts` and `schema-inspection.ts` go one level deeper: `'../../../src/…'` becomes `'../../../../src/…'`.
- In `migrated-data-source.ts`, `'../test-data-source.js'` becomes `'./test-data-source.js'`.
- `yarn coverage` does not run the integration specs: `yarn test:integration` is the check that matters most here.
- `test-data-source.ts` holds the `MIGRATIONS` list that every new migration must be added to. If a migration was merged meanwhile, keep its entry.
