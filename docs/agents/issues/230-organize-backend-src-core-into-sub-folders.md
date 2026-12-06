# Issue: Organize backend/src/core into sub-folders

## Description

`backend/src/core` has about 41 source files in a flat structure, plus a flat `tests/` folder. Group them into sub-folders by responsibility. This is a pure source-layout refactor: files are moved, never renamed, split, merged or changed in behavior.

## Problem

The flat `core/` folder mixes unrelated concerns (auth guards, cache interceptors, logging, validation pipes, config readers, error codes), so related files are hard to find and the folder's structure says nothing about what Core provides. Its specs are equally flat in `core/tests/`.

## Expected Behavior

- `core/` is organized in the sub-folders below, with `lazy-module-loader.service.ts` as the only file left at the root of `core/`.
- Specs mirror the groups under `core/tests/<group>/`.
- The application behaves exactly as before: the same build, lint, unit, e2e and integration suites pass, with no spec changes other than import paths.
- `core/` still never imports a feature module (`auth/`, `bank/`); the ports (`session-lookup`, `organization-membership-lookup`) stay in Core.

## Solution

### Proposed structure

- `auth/`: access-token-payload, admin-only.decorator, admin.guard, jwt.guard, origin.guard, public.decorator, current-user.decorator, boolean-metadata (shared by JwtGuard/AdminGuard/OwnerContextGuard), session-lookup (JwtGuard port), lockout-state, token-hash
- `owner/`: owner-context, owner-context.guard, owner-scoped.decorator, current-owner.decorator, min-org-role.decorator, org-role, organization-membership-lookup
- `cache/`: cache-class, cache-invalidation.decorator, cache-invalidation.interceptor, cache-policy.decorator, cache-policy.interceptor, cache-token.service
- `logging/`: log-context, logger.service, logging.module, request-context.middleware, request-context.service
- `http/`: client-request, http-exception.filter, error-codes, locked.exception
- `validation/`: strict-validation.pipe, string-validators, parse-id, parse-org-id
- `config/`: cors-config, numeric-config, secret-keys
- `lazy-module-loader.service.ts` stays at the root of `core/`: it fits no group and a one-file folder adds nothing.

### Tests

Keep the project convention (specs never colocated, always in a `tests/` folder) by mirroring the groups under `core/tests/`: `core/tests/<group>/<name>.spec.ts`.

- `cache-policy.coverage.spec.ts` goes to `tests/cache/`; `min-org-role.coverage.spec.ts` and `owner-scoped.module.e2e-spec.ts` to `tests/owner/`; `request-logging.e2e-spec.ts` to `tests/logging/`.
- `tests/support/` (route-discovery) stays shared; `console-spies.test-support.ts` moves into it. `app.module.spec.ts` stays at the `tests/` root.
- `route-discovery.ts` relative imports are updated; its `SRC_ROOT` resolution (`__dirname`-based) must keep resolving to `src/`.

### Imports

No barrel/`index.ts` files (the repo has none) and no path aliases (not configured). Rewrite relative imports mechanically with a script, using `git mv` to keep history. About 178 files reference `core/`: roughly 130 import lines in `auth/` and `bank/`, plus `app.module.ts`, `main.ts` and the specs. Verify with `tsc`, since NodeNext resolution requires the `.js` extension on every import.

### References to update

- `.codacy.yml` (3 entries for `core/logging.module.ts`)
- `proxy/dev_configuration/rules/backend.php` and `proxy/prod_configuration/rules/backend.php` (comment mentioning `core/cache-class.ts`)
- `.claude/agents/backend.md`
- `docs/agents/folder-structure.md`, `docs/agents/environment-variables.md`
- `docs/agents/architecture/backend.md` (the layout tree), `caching.md`, `modular-pattern.md`
- `docs/agents/backend/routes/*` (error-codes, parse-org-id mentions)
- Check for jest coverage paths or thresholds and for `dist/core/...` references in Docker or deploy scripts (the first grep found none outside `src/`).

### Scope

- In: moving files and specs, updating imports, updating references in docs and config.
- Out: renaming files or symbols, splitting or merging files, behavior changes, barrels, path aliases, and reorganizing other folders (`auth/`, `bank/`).

### Backward compatibility

No runtime, API or DB change; only the compiled paths under `dist/core/` change. The only breakage risk is a stale reference to an old path (config, docs, tooling).

### Testing strategy

Behavior must be identical, so the existing suite is the proof: `tsc` build, `yarn lint`, `yarn test` (unit and the e2e/coverage specs) and `test:integration` all pass with no spec content changes other than import paths. The `@CachePolicy` and `@MinOrgRole` coverage specs must still discover every controller.

### Delivery

One issue and one PR: a single script moves everything, and splitting by group would leave the folder half-organized between PRs. Merge when few PRs are open, since the change conflicts with any in-flight PR that edits imports from `core/`.

Caching, owning module, memory footprint, data sensitivity and performance/security are not affected: no routes, code or dependencies are added.

## Benefits

- Related Core files live together, so they are easier to find and review.
- The folder structure documents what Core provides.
- Specs and docs mirror the same grouping, with no runtime risk.
