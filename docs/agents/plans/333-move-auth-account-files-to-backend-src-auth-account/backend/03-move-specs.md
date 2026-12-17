# Move account specs
`git mv` the five account specs into `backend/tests/auth/account/` and rewrite their relative
imports (every `../../src/...` becomes `../../../src/...`, and the source paths point at the new
`account/` location).

Moves and rewrites:
- `account.service.spec.ts`: `./support/account-service-setup.js` -> `../support/account-service-setup.js`;
  `../../src/auth/account.service.js` -> `../../../src/auth/account/account.service.js`;
  `../../src/auth/entities/user.entity.js` -> `../../../src/auth/entities/user.entity.js`;
  `../../src/core/http/error-codes.js` -> `../../../src/core/http/error-codes.js`.
- `account.service.update.spec.ts`: support setup -> `../support/...`; account service ->
  `../../../src/auth/account/account.service.js`; user entity -> `../../../src/auth/entities/user.entity.js`.
- `account.service.update-rejections.spec.ts`: support setup -> `../support/...`; account
  service -> `../../../src/auth/account/account.service.js`; `../../src/core/http/locked.exception.js`
  -> `../../../src/core/http/locked.exception.js`.
- `account-edit-abuse-guard.service.spec.ts`: `../../src/auth/account-edit-abuse-guard.service.js`
  -> `../../../src/auth/account/account-edit-abuse-guard.service.js`;
  `../../src/auth/entities/account-edit-lockout.entity.js` -> `../../../src/auth/entities/account-edit-lockout.entity.js`.
- `auth.controller.account.e2e-spec.ts`: `./auth.controller.e2e-test-support.js` ->
  `../auth.controller.e2e-test-support.js`; `./support/error-body.js` -> `../support/error-body.js`;
  `../../src/core/http/error-codes.js` -> `../../../src/core/http/error-codes.js`.

## Files to Change
- `backend/tests/auth/account.service.spec.ts` -> `backend/tests/auth/account/account.service.spec.ts`
- `backend/tests/auth/account.service.update.spec.ts` -> `backend/tests/auth/account/account.service.update.spec.ts`
- `backend/tests/auth/account.service.update-rejections.spec.ts` -> `backend/tests/auth/account/account.service.update-rejections.spec.ts`
- `backend/tests/auth/account-edit-abuse-guard.service.spec.ts` -> `backend/tests/auth/account/account-edit-abuse-guard.service.spec.ts`
- `backend/tests/auth/auth.controller.account.e2e-spec.ts` -> `backend/tests/auth/account/auth.controller.account.e2e-spec.ts`
