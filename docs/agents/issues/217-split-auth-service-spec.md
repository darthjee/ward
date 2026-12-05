# Issue: Split auth service spec

## Description

Split `backend/src/auth/tests/auth.service.spec.ts` into three smaller unit specs along its existing `describe` boundaries, extracting the shared `AuthService` test setup into `backend/src/auth/tests/support/auth-service-setup.ts`. Part of #211 (reduce spec file size). Owner: backend agent, `auth` module.

## Problem

`backend/src/auth/tests/auth.service.spec.ts` (22,655 bytes, 611 lines, ~39 `it()` blocks) holds every `AuthService` flow in one file, under seven top-level `describe` blocks:

| `describe` | Lines | Size |
| --- | --- | --- |
| `login` | 84–206 | ~120 |
| `recover` | 207–216 | ~10 |
| `register` | 217–330 | ~115 |
| `assertAvailableForUpdate` | 331–359 | ~30 |
| `refresh` | 360–543 | ~185 |
| `logout` | 544–575 | ~30 |
| `resetPassword` | 576–611 | ~35 |

All of them share one top-level `beforeEach` (lines 59–82) that builds `userRepository`, `refreshTokenRepository`, the `tokenService`/`eventEmitter`/`passwordResetService` doubles, a `UserApprovalConfig(false)`, and the service through a local `buildService()`. The `activeToken` fixture and the `stubExpiredRefreshToken()` / `stubRevokedRefreshToken()` helpers (lines 46–57) are used only by `refresh` and `logout`.

`backend/src/auth/tests/support/` already exists (`auth-requests.ts`, `build-auth-test-app.ts`, `error-body.ts`, `in-memory-organization-repos.ts`, `in-memory-repo.ts`, `in-memory-session-lookup.ts`), but holds only e2e helpers; nothing there builds `AuthService` for unit specs.

## Expected Behavior

- `auth.service.spec.ts` is replaced by three files under `backend/src/auth/tests/` (see Solution), plus `support/auth-service-setup.ts`.
- Every `it()` block present before the change still exists after it, with the same full test name; the static `it()` count and the runtime test count are stated in the pull request.
- No test is deleted and no assertion is relaxed.

### Acceptance rules

- At most three split files per domain; over-cap axes are merged. Split axes follow existing `describe` boundaries.
- Naming: `<domain>.<axis>.spec.ts` / `<domain>.<axis>.e2e-spec.ts` / `<domain>.<axis>.integration-spec.ts`, kebab-case.
- Every relative import uses the `.js` extension (ES Modules, NodeNext).
- A fixture stays local unless used by two or more files; the change that adds the second consumer moves it to `support/`. Mutated fixtures are exported as factories, others as constants.
- Shared setup that needs a per-file override takes an options object, not a second setup function.
- No production source file changes — only `tests/` directories.
- `docker-compose run ward_tests yarn coverage`, `docker-compose run --rm ward_tests yarn test:integration` and `docker-compose run ward_tests yarn lint` are green.

### Testing strategy

- Run `docker-compose run ward_tests yarn jest src/auth/tests/auth.service.spec.ts` before the change and record the runtime test total (this counts the `describe.each` in `assertAvailableForUpdate` and the `it.each`/`describe.each` cases as expanded); run the three new files after and confirm the totals match.
- Every test name present before still exists after (compare `--verbose` output).

## Solution

### Shared setup

Create `backend/src/auth/tests/support/auth-service-setup.ts`, following the precedent of `backend/src/bank/tests/support/account-service-setup.ts`:

- Export `setupAuthService(options: AuthServiceSetupOptions = {})`, returning `{ service, userRepository, refreshTokenRepository, tokenService, eventEmitter, passwordResetService }` — the same doubles the current top-level `beforeEach` builds, with the same default `jest.fn` implementations.
- `AuthServiceSetupOptions` has one field: `requireApproval?: boolean` (default `false`), which builds the `UserApprovalConfig`.
- Each split file calls it from its own `beforeEach`, keeping the current `let` + `beforeEach` style (destructuring the result into the file's `let` variables) so test bodies stay unchanged — with one exception below.

#### The approval-required `register` test

The test `stores the user as pending when approval is required` currently reassigns `userApprovalConfig = new UserApprovalConfig(true); service = buildService();` mid-test. Because `setupAuthService` builds fresh doubles, the test must rebind both the service and the repository it asserts against:

```ts
({ service, userRepository } = setupAuthService({ requireApproval: true }));
```

This is the only test body that changes; its name and assertion stay identical. (The outer `beforeEach`'s `userRepository.findOne.mockResolvedValue(null)` is lost on the new double, but `repoMock().findOne` already resolves `undefined`, so the "no existing user" path is unchanged — the implementer re-applies the stub explicitly if needed for clarity.)

#### Stays local (single consumer after the split)

- `activeToken`, `stubExpiredRefreshToken()` and `stubRevokedRefreshToken()` — move into `auth.service.refresh-logout.spec.ts`, their only consumer.

#### Out of scope

- `repo-mock.test-support.ts` stays where it is: it is also imported by `token.service.spec.ts`, `password-reset.service.spec.ts` and `session-status.service.spec.ts`, and moving it would touch files outside this issue.

### Split

Three files, along existing `describe` boundaries:

| File | `describe` blocks | Approx. lines |
| --- | --- | --- |
| `auth.service.login-register.spec.ts` | `login`, `register`, `assertAvailableForUpdate` | ~265 |
| `auth.service.refresh-logout.spec.ts` | `refresh`, `logout` | ~215 |
| `auth.service.recovery.spec.ts` | `recover`, `resetPassword` | ~45 |

- `login-register` names both flows explicitly, since the e2e side splits them (`auth.controller.login.e2e-spec.ts` / `auth.controller.register.e2e-spec.ts`) but the three-file cap merges them here; `assertAvailableForUpdate` is the registration-availability check and rides along.
- `refresh` and `logout` stay together because both depend on the refresh-token fixture and stubs, which keeps those local (mirrors `auth.controller.refresh-logout.e2e-spec.ts`).
- `recover` and `resetPassword` are both password-recovery delegations to `PasswordResetService` (mirrors `auth.controller.recovery.e2e-spec.ts`).
- `auth.service.spec.ts` is deleted once its contents are moved.
- Each file keeps an outer `describe('AuthService', ...)` so test names in reports are unchanged.

### Scope

- In scope: `auth.service.spec.ts` and the new `support/auth-service-setup.ts` only.
- Out of scope: other large auth specs (`admin.service.spec.ts`, `account.service.spec.ts`, `password-reset.service.spec.ts`) — not part of #211's list; any split would be a separate issue. Moving `repo-mock.test-support.ts`.
- No production source changes.

### Sequencing

Independent; can proceed in parallel with the other #211 sub-issues.

### Not applicable

Backward compatibility, performance and security, data sensitivity, memory footprint and caching: none apply, because only test files change.

## Benefits

- Smaller, focused spec files that are easier to navigate and review, aligned with the existing auth controller e2e split.
- A reusable `setupAuthService` helper for any future `AuthService` unit spec.
