# Issue: Move Core and Mail test support into backend/tests/support

## Description

Part of Epic #363, which gathers all backend test support code in `backend/tests/support/<module>/`. This issue moves the Core and Mail files and documents the new convention. Only file locations, file names and the paths that point to them change.

Do this one first: it sets the convention the other sub-issues follow.

Responsible agents: **backend** for `backend/tests/`, **architect** for `docs/agents/` and the agent files.

## Problem

Test support code is spread over one `support/` folder per module, plus loose `*test-support.ts` files at some module test roots, and `docs/agents/contributing.md` documents both places. Core and Mail are the smallest modules, so they go first.

## Expected Behavior

- The files listed below live at their new paths, and no file or import uses the old ones.
- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates, import reordering and the documentation listed below.
- The documentation states where support files live.

## Solution

### Files to move

| From | To |
|------|----|
| `tests/core/support/console-spies.test-support.ts` | `tests/support/core/console-spies.ts` |
| `tests/core/support/route-discovery.ts` | `tests/support/core/route-discovery.ts` |
| `tests/mail/support/mail-service-setup.ts` | `tests/support/mail/mail-service-setup.ts` |
| `tests/mail/support/mail.fixtures.ts` | `tests/support/mail/mail.fixtures.ts` |

Seven specs import them: four in `tests/core/` (`cache/`, `owner/`, `logging/`) and three in `tests/mail/mail.service/`. From those folders `'../support/X.js'` becomes `'../../support/<module>/X.js'`.

### Rules

- Use `git mv`, so review shows renames. Do not edit the content of any file beyond its paths, and leave no re-export files at the old paths.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`). ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint settings: they match `tests/**`, so they already cover the new folder.
- If a support file was added since this issue was written, move it by the same rule.
- Finish by searching for the old paths in `backend/`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`. None may remain for what this issue moves.

### Documentation

- `docs/agents/contributing.md`: replace the "Root and `support/`" rule, and adjust "Shared helpers stay in `support/`". The new convention:
  - support code lives in `tests/support/<module>/`, never between the specs;
  - a large module may group it by concern, as Bank does;
  - files there carry no `test-support` suffix, because the folder already says it;
  - Database, Auth and Bank are still being moved (Epic #363). The Bank sub-issue, the last one, removes this note.
- `docs/agents/folder-structure.md`: the `tests/` row.
- `docs/agents/architecture/backend.md`: only the sentence "Specs and test support live in `backend/tests/<module>/`". Its other mentions belong to the Database and Auth sub-issues.
- `.claude/agents/backend.md` and `.github/agents/backend.agent.md`: they say support files live in `backend/tests/<module>/`.
- `docs/agents/modules/mail.md` and `docs/agents/modules/auth/organizations/owner-context.md`: the old paths.

## Notes

- Files that leave `tests/<module>/support/` keep their folder depth, so their paths into `src/` do not change. That includes `SRC_ROOT` in `route-discovery.ts`, which is built from `__dirname`.
- `tests/mail/fixtures/` is template data read by a single spec. It stays where it is.
- `cache-policy.coverage.spec.ts` also names the path in a comment: `support/route-discovery.ts` becomes `support/core/route-discovery.ts`.
