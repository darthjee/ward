# Transitional spec-location rule in agent instructions
Update `.claude/agents/backend.md` so that agents put new specs in the right place during the migration:
- Scope line (around line 17, `` `backend/src/*/tests/` — Jest unit and e2e specs ``): also list `` `backend/tests/<module>/` `` as a spec location (transitional, see Epic #253).
- Spec-location bullet (around lines 143–145, "Spec files live in `src/<module>/tests/`…"): during the migration, specs for modules already moved (initially `health`) live in `backend/tests/<module>/`, mirroring the old `tests/` subtree and importing from `src/` with plain relative `.js` imports. Specs for every other module stay in `src/<module>/tests/` (or `src/core/tests/<group>/`) until that module's sub-issue moves them. Drop the "or `src/health/tests/`" wording, since that folder no longer exists.
- Optionally add a short note near lines 57–58 (tsconfig.build) saying `nest build` pins `rootDir: ./src` / `include: src/**/*.ts`, so `backend/tests/` is never compiled into `dist/`.

Keep the change minimal. The full rewrite of docs and agent instructions belongs to #260.

## Files to Change
- `.claude/agents/backend.md` — transitional spec-location rule and scope line
