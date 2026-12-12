# Widen tsconfig and pin the build config
`backend/tsconfig.json`:
- `"rootDir": "./src"` → `"rootDir": "."`
- `"include": ["src/**/*.ts"]` → `"include": ["src/**/*.ts", "tests/**/*.ts"]`

Both must change together. Including `tests/` while `rootDir` is still `./src` fails with TS6059. `yarn typecheck` (`tsc --noEmit -p tsconfig.json`) then covers `tests/`.

`backend/tsconfig.build.json` (used by `nest build` via `nest-cli.json`): add `"rootDir": "./src"` under `compilerOptions` and `"include": ["src/**/*.ts"]`. Keep the full `exclude` list (`node_modules`, `dist`, `**/*.spec.ts`, `**/*.e2e-spec.ts`, `src/**/tests/**`), because `exclude` is not merged across `extends`. The build must keep emitting `dist/main.js`, `dist/database/...` and `dist/mail/templates` (Nest assets are relative to `sourceRoot: src`).

Verify with `docker-compose run --rm ward_tests yarn build` and then `ls dist`. `main.js` must be present, and `src/`, `tests/` and spec files must be absent. Also verify that `yarn start:dev` (in the `ward_app` service) still boots.

## Files to Change
- `backend/tsconfig.json` — `rootDir: "."`, include `tests/**/*.ts`
- `backend/tsconfig.build.json` — pin `rootDir: "./src"` and `include: ["src/**/*.ts"]`, keep excludes
