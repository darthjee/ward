# Record the baseline and move the auth specs

**Baseline first:** before moving anything, run `yarn coverage` and `yarn test:integration` in `ward_tests` and note the suite and test totals of each. Step 04 compares against them.

Then `git mv` each group below into its folder, keeping file names, and apply the path rewrite rule from [backend.md](../backend.md#path-rewrite-rule).

**Root specs:** their `./auth.controller.e2e-test-support.js`, `./authorization-request.controller.e2e-test-support.js` and `./support/...` imports become `../...`, because those files do not move.

**Shared helper:** `git mv` `device-authorization/authorization-request.service.test-support.ts` to `support/`, keeping its name. It stays at the same depth, so its own `../../../src/...` imports do not change. Update its seven importers:

- the five moved `authorization-request.service.*.spec.ts`: `'../../support/authorization-request.service.test-support.js'`
- `authorization-request-abuse-guard.service.spec.ts` and `authorization-request-transition.spec.ts`, which stay in place: `'../support/authorization-request.service.test-support.js'`

**Comments:** in `auth.service.recovery.spec.ts`, two comments name `password-recovery/password-reset.service.spec.ts`; change them to `password-recovery/password-reset.service/password-reset.service.spec.ts`, rewrapping if needed. Comments that give only a file name stay.

## Files to Change
All under `backend/tests/auth/`:

- `auth.controller.{csrf,guard,login,register,session-gate,skip-cache,user-status}.e2e-spec.ts`, `auth.controller.spec.ts` — to `auth.controller/` (8)
- `auth.service.{login-register,recovery,refresh-logout}.spec.ts` — to `auth.service/` (3)
- `account/account.service{,.update,.update-rejections}.spec.ts` — to `account/account.service/` (3)
- `admin/admin.controller{,.review,.review.approve,.review.deny}.e2e-spec.ts` — to `admin/admin.controller/` (4)
- `admin/admin.service{,.edit,.recovery}.spec.ts` — to `admin/admin.service/` (3)
- `device-authorization/authorization-request.controller.{abuse-hardening,approver,create,poll}.e2e-spec.ts` — to `device-authorization/authorization-request.controller/` (4)
- `device-authorization/authorization-request.service.{authorize,create,deny,listOpenForUser,poll}.spec.ts` — to `device-authorization/authorization-request.service/` (5)
- `organizations/organization.controller.{create,not-found,read,rename}.e2e-spec.ts` — to `organizations/organization.controller/` (4)
- `password-recovery/password-reset.service{,.recover}.spec.ts` — to `password-recovery/password-reset.service/` (2)
- `sessions/session.service.spec.ts`, `sessions/session.service.integration-spec.ts` — to `sessions/session.service/` (2)
- `device-authorization/authorization-request.service.test-support.ts` — to `support/`
- `device-authorization/authorization-request-abuse-guard.service.spec.ts`, `device-authorization/authorization-request-transition.spec.ts` — import path of the helper only
