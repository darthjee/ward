# Move source files and specs with git mv
Create the group folders under `backend/src/core/` and `backend/src/core/tests/` and move every file with `git mv` (to keep history), following the layout in `plan.md`. Do it with one script (kept in the scratchpad, not committed) driven by a single `file -> group` map so the same map can feed step 02. Nothing is renamed. Specs go to `tests/<group>/` of the source file they cover; apply the special cases from `plan.md` (`*.coverage.spec.ts`, `owner-scoped.module.e2e-spec.ts`, `request-logging.e2e-spec.ts`, `console-spies.test-support.ts` -> `tests/support/`). `app.module.spec.ts`, `lazy-module-loader.spec.ts`, `lazy-module-loader.service.ts` and `support/route-discovery.ts` do not move.

## Files to Change
- `backend/src/core/*.ts` — moved into `auth/`, `owner/`, `cache/`, `logging/`, `http/`, `validation/`, `config/`
- `backend/src/core/tests/*.spec.ts`, `*.e2e-spec.ts`, `console-spies.test-support.ts` — moved into `tests/<group>/` (and `tests/support/`)
