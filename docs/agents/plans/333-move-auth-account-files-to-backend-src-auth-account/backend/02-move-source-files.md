# Move account source files
`git mv` the source files and rewrite relative imports in them and in their importers.

Moves:
- `backend/src/auth/account.service.ts` -> `backend/src/auth/account/account.service.ts`
- `backend/src/auth/account-edit-abuse-guard.service.ts` -> `backend/src/auth/account/account-edit-abuse-guard.service.ts`
- `backend/src/auth/dto/update-account.dto.ts` -> `backend/src/auth/account/dto/update-account.dto.ts`

Import rewrites inside moved files:
- `account/account.service.ts`: `./assert-any-field-present.js`, `./auth.service.js`,
  `./entities/user.entity.js`, `./user-locale.js`, `./user-update.service.js` gain a `../`
  prefix (`../assert-any-field-present.js`, etc.); `../core/http/error-codes.js` and
  `../core/http/locked.exception.js` become `../../core/http/...`.
  `./account-edit-abuse-guard.service.js` and `./dto/update-account.dto.js` stay unchanged.
- `account/account-edit-abuse-guard.service.ts`: `./entities/account-edit-lockout.entity.js`
  -> `../entities/account-edit-lockout.entity.js`; `../core/auth/lockout-state.js` ->
  `../../core/auth/lockout-state.js`; `../core/config/numeric-config.js` ->
  `../../core/config/numeric-config.js`.
- `account/dto/update-account.dto.ts`: `./user-field-changes.dto.js` ->
  `../../dto/user-field-changes.dto.js`.

Importers to update:
- `backend/src/auth/auth.controller.ts`: `./account.service.js` -> `./account/account.service.js`;
  `./dto/update-account.dto.js` -> `./account/dto/update-account.dto.js`.
- `backend/src/auth/auth.module.ts`: `./account.service.js` -> `./account/account.service.js`;
  `./account-edit-abuse-guard.service.js` -> `./account/account-edit-abuse-guard.service.js`.
- `backend/tests/auth/auth.controller.spec.ts`: `../../src/auth/account.service.js` ->
  `../../src/auth/account/account.service.js`.
- `backend/tests/auth/support/account-service-setup.ts`: `../../../src/auth/account.service.js`
  -> `../../../src/auth/account/account.service.js`;
  `../../../src/auth/account-edit-abuse-guard.service.js` ->
  `../../../src/auth/account/account-edit-abuse-guard.service.js`.

Then run `yarn typecheck` via docker-compose to confirm nothing else breaks (re-grep `src/` and
`tests/` for the old specifiers).

## Files to Change
- `backend/src/auth/account.service.ts` (moved) — import rewrites
- `backend/src/auth/account-edit-abuse-guard.service.ts` (moved) — import rewrites
- `backend/src/auth/dto/update-account.dto.ts` (moved) — import rewrite
- `backend/src/auth/auth.controller.ts` — import paths
- `backend/src/auth/auth.module.ts` — import paths
- `backend/tests/auth/auth.controller.spec.ts` — import path
- `backend/tests/auth/support/account-service-setup.ts` — import paths
