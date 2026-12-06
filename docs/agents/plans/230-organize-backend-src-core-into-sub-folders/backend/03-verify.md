# Verify build, lint and tests
Run everything via `docker-compose run --rm backend ...`: `yarn build` (tsc errors reveal any missed `.js` specifier), `yarn lint`, `yarn test` (including `cache-policy.coverage.spec.ts` and `min-org-role.coverage.spec.ts`, which must still discover every controller in `KNOWN_CONTROLLERS`), and `yarn test:integration`. Confirm `git diff -M --stat` shows only renames plus import-line edits (no content changes in specs beyond imports), `git status` shows no leftover files in `core/tests/` root other than `app.module.spec.ts` and `lazy-module-loader.spec.ts`, and `grep -rn "from '\./\|from '\.\./" backend/src/core` has no import that crosses into `auth/` or `bank/`. Also grep `backend/` (excluding `node_modules`, `dist`, `coverage`, `report`) for remaining old paths like `core/logging.module` or `dist/core/`.

## Files to Change
- None expected beyond fixes for failures found by the checks above.
