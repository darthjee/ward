# Capture baseline and update Jest config
Before touching anything, run `yarn test`, `yarn test:integration` and `yarn coverage` through `docker-compose run --rm ward_tests`. Record the suite/test counts and the coverage summary for the acceptance comparison.

Then update `backend/jest.config.mjs`:
- `rootDir: 'src'` → `rootDir: '.'`, and add `roots: ['src', 'tests']`.
- Prefix every `collectCoverageFrom` entry with `src/`: `src/**/*.(t|j)s`, `!src/**/*.spec.ts`, `!src/**/*.e2e-spec.ts`, `!src/**/*.integration-spec.ts`, `!src/main.ts`, `!src/app.module.ts`, `!src/mail/mail.module.ts`, `!src/database/**`. Without the prefix, the exclusions stop matching, and `tests/**` plus the root `*.mjs` configs would be counted.
- `coverageDirectory: '../coverage'` → `'coverage'`, so the report stays at `backend/coverage/lcov.info` (used by the Codacy upload in CircleCI).
- Leave `testRegex`, `transform` (swc) and `moduleNameMapper` (`^(\.{1,2}/.*)\.js$`) as they are. They already work for `../../src/...js` imports.
- Update the path comments (the coverage-exclusion comment block) to the `src/`-prefixed form.

`backend/jest.integration.config.mjs` spreads the base config and inherits `rootDir`/`roots`, so it needs no functional change. Update its comment only if it describes `rootDir` as `src`.

## Files to Change
- `backend/jest.config.mjs` — `rootDir: '.'`, `roots`, `src/`-prefixed coverage globs, `coverageDirectory: 'coverage'`, comments
- `backend/jest.integration.config.mjs` — comment touch-up only, if needed
