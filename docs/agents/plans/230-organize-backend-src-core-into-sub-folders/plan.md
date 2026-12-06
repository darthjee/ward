# Plan: Organize backend/src/core into sub-folders

Issue: [230-organize-backend-src-core-into-sub-folders.md](../../issues/230-organize-backend-src-core-into-sub-folders.md)

## Overview
Pure layout refactor: move the ~41 flat files of `backend/src/core/` (and the flat `core/tests/`) into responsibility groups with `git mv`, rewrite every relative import mechanically, and update stale path references in config and docs. No file is renamed, split, merged or changed in behavior; `lazy-module-loader.service.ts` stays at the `core/` root. The existing suites are the proof of equivalence.

## Agents involved

- [backend](backend.md)
- [proxy](proxy.md)

## Shared contracts

The target layout is the single contract every agent (and the architect's doc updates) must agree on. File names are unchanged; only the folder changes.

| Group | Files (all `backend/src/core/<group>/<file>.ts`) |
|-------|----------------------------------------------|
| `auth/` | access-token-payload, admin-only.decorator, admin.guard, jwt.guard, origin.guard, public.decorator, current-user.decorator, boolean-metadata, session-lookup, lockout-state, token-hash |
| `owner/` | owner-context, owner-context.guard, owner-scoped.decorator, current-owner.decorator, min-org-role.decorator, org-role, organization-membership-lookup |
| `cache/` | cache-class, cache-invalidation.decorator, cache-invalidation.interceptor, cache-policy.decorator, cache-policy.interceptor, cache-token.service |
| `logging/` | log-context, logger.service, logging.module, request-context.middleware, request-context.service |
| `http/` | client-request, http-exception.filter, error-codes, locked.exception |
| `validation/` | strict-validation.pipe, string-validators, parse-id, parse-org-id |
| `config/` | cors-config, numeric-config, secret-keys |
| root | `lazy-module-loader.service.ts` (stays) |

Specs mirror this under `backend/src/core/tests/<group>/<name>.spec.ts` (same group as the source file they cover). Special cases: `cache-policy.coverage.spec.ts` -> `tests/cache/`; `min-org-role.coverage.spec.ts` and `owner-scoped.module.e2e-spec.ts` -> `tests/owner/`; `request-logging.e2e-spec.ts` -> `tests/logging/`; `console-spies.test-support.ts` -> `tests/support/`; `tests/support/route-discovery.ts` and `tests/app.module.spec.ts` and `tests/lazy-module-loader.spec.ts` stay where they are.

Old path -> new path example: `core/cache-class.ts` -> `core/cache/cache-class.ts`.

## Architect-owned changes (not delegated; do after/alongside backend)

Docs and root-level config that no specialist owns:

- `.codacy.yml` — 3 entries `backend/src/core/logging.module.ts` -> `backend/src/core/logging/logging.module.ts`.
- `.claude/agents/backend.md` — lines mentioning `src/core/`, `src/core/lazy-module-loader.service.ts` (unchanged path) and the spec location note; describe the new sub-folders.
- `docs/agents/folder-structure.md` (the `src/core/` row), `docs/agents/environment-variables.md`, `docs/agents/architecture/backend.md` (layout tree), `docs/agents/architecture/caching.md`, `docs/agents/architecture/modular-pattern.md`, `docs/agents/architecture/security.md`, `docs/agents/modules/auth.md`, `docs/agents/modules/auth/organizations.md`, `docs/agents/backend/routes/**` (admin, auth, auth/organizations, bank/reconciliations: error-codes / parse-org-id mentions). Re-grep `core/` in `docs/agents` (excluding `issues/` and `plans/`) at the end to catch stragglers.
- Confirmed no jest coverage path/threshold, `tsconfig`, `nest-cli.json`, eslint, Docker, CircleCI or deploy-script reference to `core/` files (only `jest.config.mjs` globs by pattern and is unaffected).

## CI Checks
- `backend`: `docker-compose run --rm backend yarn lint` (CI backend lint job), `yarn build` (`nest build`/tsc), `yarn test`, `yarn test:integration` — run through `docker-compose run`, never on the host.

## Notes
- Merge when few PRs are open: this conflicts with any in-flight PR editing `core/` imports.
- Delivery is one issue / one PR; do not split by group.
