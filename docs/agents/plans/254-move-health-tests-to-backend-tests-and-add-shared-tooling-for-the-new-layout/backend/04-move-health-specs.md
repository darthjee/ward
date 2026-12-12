# Move the health specs
Use `git mv` to move:
- `backend/src/health/tests/health.controller.spec.ts` → `backend/tests/health/health.controller.spec.ts`
- `backend/src/health/tests/health.service.spec.ts` → `backend/tests/health/health.service.spec.ts`

`backend/src/health/tests/` must be gone afterwards.

Rewrite only the relative imports, using plain relative paths with an explicit `.js` suffix and no alias:
- controller spec: `../../core/cache/cache-policy.interceptor.js` → `../../src/core/cache/cache-policy.interceptor.js`; `../health.controller.js` → `../../src/health/health.controller.js`; `../health.service.js` → `../../src/health/health.service.js`
- service spec: `../../core/logging/logger.service.js` → `../../src/core/logging/logger.service.js`; `../health.service.js` → `../../src/health/health.service.js`

Make no other content change. `import/order` stays satisfied (external imports first, parent imports alphabetised).

Then run the full check set (`yarn test`, `yarn coverage`, `yarn test:integration`, `yarn lint`, `yarn typecheck`, `yarn build`) through `docker-compose run --rm ward_tests` and compare against the step 01 baseline. Suite and test counts must be identical and coverage percentages unchanged, with no `tests/` entries in the report. The cache-policy coverage spec (`src/core/tests/support/route-discovery.ts`) still discovers `HealthController` from `src/health/`.

## Files to Change
- `backend/src/health/tests/health.controller.spec.ts` → `backend/tests/health/health.controller.spec.ts` — move + import rewrite
- `backend/src/health/tests/health.service.spec.ts` → `backend/tests/health/health.service.spec.ts` — move + import rewrite
