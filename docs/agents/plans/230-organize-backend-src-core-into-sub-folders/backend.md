# Backend Plan: Organize backend/src/core into sub-folders

Main plan: [plan.md](plan.md)

## Shared contracts

Follow the group layout table in [plan.md](plan.md#shared-contracts) exactly: file names never change, only their folder. `lazy-module-loader.service.ts` stays at the root of `core/`. Specs mirror the groups under `core/tests/<group>/`. `core/` must still never import a feature module (`auth/`, `bank/`), and the ports `session-lookup` and `organization-membership-lookup` stay in Core.

## Steps

- [01 — Move source files and specs with git mv](backend/01-move-files.md)
- [02 — Rewrite relative imports](backend/02-rewrite-imports.md)
- [03 — Verify build, lint and tests](backend/03-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm backend yarn lint`, `yarn build`, `yarn test`, `yarn test:integration`

## Notes
- No barrels (`index.ts`) and no path aliases. Imports are relative and must keep the `.js` extension (NodeNext).
- No spec content changes other than import paths.
- `route-discovery.ts` stays in `core/tests/support/`, so its `SRC_ROOT = resolve(__dirname, '..', '..', '..')` keeps resolving to `src/`; only its four `../../*.js` imports change.
