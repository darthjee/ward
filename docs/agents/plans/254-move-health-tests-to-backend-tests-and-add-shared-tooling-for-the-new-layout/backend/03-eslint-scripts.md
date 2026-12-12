# Lint the tests folder
In `backend/package.json`, change `"lint": "eslint src"` → `"eslint src tests"` and `"lint_fix": "eslint src --fix"` → `"eslint src tests --fix"`.

`backend/eslint.config.mjs` needs no change. It is not type-aware (no `parserOptions.project`), its `**/*.ts` block and spec override (`**/*.spec.ts`, `**/*.e2e-spec.ts`, `**/*.integration-spec.ts` → `globals.jest`) are glob-based, and nothing is tied to `src/`. ESLint fails on a directory with no matching files, so run lint only after step 04 has populated `tests/health/`, or do steps 03 and 04 in the same commit.

## Files to Change
- `backend/package.json` — `lint` / `lint_fix` scripts lint `src tests`
