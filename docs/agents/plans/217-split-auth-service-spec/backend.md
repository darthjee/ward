# Backend Plan: Split auth service spec

Main plan: [plan.md](plan.md)

## Overview
Replace `backend/src/auth/tests/auth.service.spec.ts` with three smaller unit specs and one shared
setup helper. Every test name and assertion is preserved; only the approval-required `register`
test body changes (it rebinds `service` and `userRepository` from the helper instead of rebuilding
the service on the old doubles). No production source changes.

## Context
- Current file: 611 lines, one outer `describe('AuthService')` (line 20) containing seven
  top-level blocks: `login` (84), `recover` (207, comment at 204-206), `register` (217),
  `assertAvailableForUpdate` (331), `refresh` (360), `logout` (544), `resetPassword` (576,
  comment at 572-575).
- Shared top-level `beforeEach` (lines 59-82) builds `userRepository`, `refreshTokenRepository`
  (via `repoMock()` from `./repo-mock.test-support.js`), `tokenService` (`issueTokens`,
  `rotateTokens`, `hashToken` -> `` `hashed:${token}` ``, `revokeToken`, `revokeUserTokens`),
  `eventEmitter` (`emit`), `passwordResetService` (`recover`, `resetPassword`),
  `new UserApprovalConfig(false)`, and the service via local `buildService()`.
- `activeToken`, `stubExpiredRefreshToken()`, `stubRevokedRefreshToken()` (lines 46-57) are used
  only by `refresh` and `logout`.
- Test counts (from source, confirm with a real `--verbose` run): 40 static `it(`, 1 `it.each`,
  2 `describe.each`; **47 runtime tests** total.

  | New file | describes | runtime tests |
  | --- | --- | --- |
  | `auth.service.login-register.spec.ts` | `login` (10), `register` (8), `assertAvailableForUpdate` (3) | 21 |
  | `auth.service.refresh-logout.spec.ts` | `refresh` (18), `logout` (4) | 22 |
  | `auth.service.recovery.spec.ts` | `recover` (1), `resetPassword` (3) | 4 |

- Precedent: `backend/src/bank/tests/support/account-service-setup.ts` (exported options
  `interface` with doc-commented optional fields, defaults resolved with `??`, full JSDoc,
  returns a flat object, builds the service with `x as never` casts, fresh doubles per call).
  Unlike its consumers (which destructure per test), these specs keep `let` + `beforeEach`,
  destructuring with parentheses: `({ service, userRepository, ... } = setupAuthService());`.

## Steps

- [01 — Add setupAuthService helper](backend/01-add-auth-service-setup.md)
- [02 — Create login-register spec](backend/02-login-register-spec.md)
- [03 — Create refresh-logout spec](backend/03-refresh-logout-spec.md)
- [04 — Create recovery spec, delete the original, verify](backend/04-recovery-spec-and-cleanup.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- Run `docker-compose run --rm ward_tests yarn jest src/auth/tests/auth.service.spec.ts --verbose`
  **before** any change and save the test-name list and total (expected 47); state static `it()`
  count (40 static `it`, plus 1 `it.each` and 2 `describe.each`) and the runtime total in the PR.
- `jest.config.mjs` `testRegex` is `.*\.(spec|e2e-spec)\.ts$`, so the new spec names are picked
  up and `support/auth-service-setup.ts` is not run as a test. It is counted in coverage (like
  the other support helpers); there are no thresholds.
- ESLint's test override (`max-lines: off`, Jest globals) does not cover `support/*.ts`: the
  helper falls under production rules (JSDoc `check-param-names`/`check-tag-names` are errors),
  so give it full JSDoc like the bank precedent. `jest.fn` in a support file is already fine
  there.
- Every relative import must use the `.js` extension (NodeNext).
- `repo-mock.test-support.ts` stays where it is (also used by other specs) — out of scope.
- Docs follow-up (architect, not backend): `docs/agents/modules/auth.md` (~line 383) lists
  `auth/tests/auth.service.spec.ts`; after the split it should list the three new files and the
  `support/auth-service-setup.ts` helper.
