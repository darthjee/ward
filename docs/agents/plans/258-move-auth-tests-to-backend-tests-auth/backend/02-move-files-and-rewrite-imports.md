# Move files and rewrite imports

Move the whole tree with `git mv` so history follows, then rewrite relative imports. Do both in the same step: the tree does not typecheck between them.

1. `git mv backend/src/auth/tests backend/tests/auth` (creates `backend/tests/auth/`, `backend/tests/auth/integration/`, `backend/tests/auth/support/`). Confirm `backend/src/auth/tests/` no longer exists.
2. Rewrite imports with this rule (depth is preserved; only `src/` or `src/auth/` is inserted):
   - **Top level** (`tests/auth/<file>.ts`):
     - `'../<x>.js'` (into `src/auth`) → `'../../src/auth/<x>.js'` (~100 occurrences).
     - `'../../<module>/<x>.js'` (other modules: `core`, `mail`, `database`, ...) → `'../../src/<module>/<x>.js'` (~29).
     - `'./<x>.js'` and `'./support/<x>.js'` — unchanged.
   - **`support/`** (`tests/auth/support/<file>.ts`):
     - `'../../<x>.js'` (into `src/auth`) → `'../../../src/auth/<x>.js'`.
     - `'../../../<module>/<x>.js'` → `'../../../src/<module>/<x>.js'`.
     - `'../repo-mock.test-support.js'`, `'../auth.controller.e2e-test-support.js'`, `'./<sibling>.js'` — unchanged (test-to-test).
   - **`integration/`** (`tests/auth/integration/<file>.ts`):
     - `'../../<x>.js'` (entities, `token.service.js`, `session.service.js`) → `'../../../src/auth/<x>.js'`.
     - `'../../../database/tests/integration/test-data-source.js'` → `'../../../src/database/tests/integration/test-data-source.js'` (#257 not merged yet).
3. Leave the string literal `'../x'` in `organization-invalidation.spec.ts` alone (test data).
4. No other content changes.

## Files to Change
- `backend/src/auth/tests/**` → `backend/tests/auth/**` — moved via `git mv` (78 files).
- `backend/tests/auth/*.ts` — import paths into `src/` rewritten.
- `backend/tests/auth/support/*.ts` — import paths into `src/` rewritten.
- `backend/tests/auth/integration/*.integration-spec.ts` — import paths into `src/` rewritten, including the `test-data-source.js` import.
