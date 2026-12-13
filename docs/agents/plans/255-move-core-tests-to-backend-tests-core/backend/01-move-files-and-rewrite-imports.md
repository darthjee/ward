# Move the files and rewrite imports

Move every file under `backend/src/core/tests/` to `backend/tests/core/` with `git mv` so history follows, keeping the subtree. Then remove the now-empty `backend/src/core/tests/`.

The new tree:
- Root files: `app.module.spec.ts`, `lazy-module-loader.spec.ts`.
- Subfolders: `auth/`, `cache/`, `config/`, `http/`, `logging/`, `owner/`, `support/`, `validation/`.

Rewrite only the imports that point into `src/`. Use plain relative paths with the explicit `.js` suffix and no alias.

| Where | Old import | New import |
|---|---|---|
| Files in `tests/core/<group>/` | `'../../<group>/<file>.js'` (same-group and cross-group alike) | `'../../../src/core/<group>/<file>.js'` |
| `tests/core/lazy-module-loader.spec.ts` | `'../lazy-module-loader.service.js'` | `'../../src/core/lazy-module-loader.service.js'` |
| `tests/core/app.module.spec.ts` | `'../../app.module.js'` | `'../../src/app.module.js'` |
| `tests/core/owner/owner-scoped.module.e2e-spec.ts` | `'../../lazy-module-loader.service.js'` | `'../../../src/core/lazy-module-loader.service.js'` |

- `app.module.spec.ts` points at `backend/src/app.module.ts`, not at anything under `core/`.
- Leave intra-tests imports (`'../support/route-discovery.js'`, `'../support/console-spies.test-support.js'`) unchanged, since the subtree is mirrored.
- Do not change any test content beyond import paths.

## Files to Change
- `backend/src/core/tests/**` → `backend/tests/core/**` (36 files, `git mv`):
  - root: `app.module.spec.ts`, `lazy-module-loader.spec.ts`
  - `auth/` (7)
  - `cache/` (5)
  - `config/` (3)
  - `http/` (2)
  - `logging/` (5)
  - `owner/` (7)
  - `support/` (2)
  - `validation/` (3)
- Each moved file: import paths into `src/` are rewritten as described above.
